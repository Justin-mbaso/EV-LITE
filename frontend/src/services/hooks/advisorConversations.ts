import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import * as advisorApi from "@/services/api/modules/advisorConversations";

const PAGE_SIZE = 20;
const PROCESSING_POLL_LIMIT_MS = 90_000;

export type PendingAdvisorRequest = advisorApi.AdvisorSendInput & {
  state: "sending" | "retryable";
  canRetry?: boolean;
  errorCode?: string;
  errorMessage?: string;
  resetsAt?: string;
  used?: number;
  limit?: number;
};

type PendingAdvisorReference = Pick<advisorApi.AdvisorSendInput, "conversationId" | "requestId">;

const STORAGE_PREFIX = "evlite.smart-advisor.v1";

function storageKey(userId: string, kind: "active" | "pending") {
  return `${STORAGE_PREFIX}:${encodeURIComponent(userId)}:${kind}`;
}

function getSessionStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

function readActiveConversationId(userId: string): string | null {
  if (!userId) return null;
  try {
    const value = getSessionStorage()?.getItem(storageKey(userId, "active"));
    return value && value.length <= 128 ? value : null;
  } catch {
    return null;
  }
}

function writeActiveConversationId(userId: string, conversationId: string | null) {
  if (!userId) return;
  try {
    const storage = getSessionStorage();
    if (!storage) return;
    const key = storageKey(userId, "active");
    if (conversationId) storage.setItem(key, conversationId);
    else storage.removeItem(key);
  } catch {
    // The authenticated API remains authoritative if browser storage is unavailable.
  }
}

function readPendingReference(userId: string): PendingAdvisorReference | null {
  if (!userId) return null;
  try {
    const raw = getSessionStorage()?.getItem(storageKey(userId, "pending"));
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<PendingAdvisorReference>;
    if (
      typeof value.conversationId !== "string" || value.conversationId.length > 128 ||
      typeof value.requestId !== "string" || !/^[A-Za-z0-9_-]{16,128}$/.test(value.requestId)
    ) return null;
    return { conversationId: value.conversationId, requestId: value.requestId };
  } catch {
    return null;
  }
}

function writePendingReference(userId: string, reference: PendingAdvisorReference): boolean {
  if (!userId) return false;
  try {
    const storage = getSessionStorage();
    if (!storage) return false;
    // Only opaque IDs are persisted. Message text is recovered from the authenticated API.
    storage.setItem(storageKey(userId, "pending"), JSON.stringify(reference));
    return true;
  } catch {
    return false;
  }
}

function clearPendingReference(userId: string) {
  if (!userId) return;
  try {
    getSessionStorage()?.removeItem(storageKey(userId, "pending"));
  } catch {
    // A later reconciliation will still be owner-scoped by the API.
  }
}

export const advisorConversationKeys = {
  root: ["smart-advisor"] as const,
  list: (userId: string) => ["smart-advisor", "history", userId] as const,
  detail: (conversationId: string) => ["smart-advisor", "conversation", conversationId] as const,
  active: (userId: string) => ["smart-advisor", "active", userId] as const,
  pending: (userId: string) => ["smart-advisor", "pending", userId] as const,
  usage: (userId: string) => ["smart-advisor", "usage", userId] as const,
};

function createRequestId(): string {
  if (typeof crypto === "undefined" || typeof crypto.randomUUID !== "function") {
    throw new Error("This browser cannot create a secure advisor request identifier.");
  }
  return crypto.randomUUID();
}

function delay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, milliseconds));
}

async function sendUntilComplete(input: advisorApi.AdvisorSendInput) {
  const deadline = Date.now() + PROCESSING_POLL_LIMIT_MS;
  let result = await advisorApi.sendAdvisorMessage(input);
  while (result.status === "processing") {
    const waitMs = Math.min(Math.max(result.retryAfterMs, 500), 5000);
    if (Date.now() + waitMs >= deadline) {
      throw Object.assign(
        new Error("Your message is still processing. Retry safely to check the same request."),
        { code: "ADVISOR_STILL_PROCESSING" }
      );
    }
    await delay(waitMs);
    // Reuse the exact message and Idempotency-Key until the backend returns its stored result.
    result = await advisorApi.sendAdvisorMessage(input);
  }
  return result;
}

function safeMutationError(error: unknown) {
  const value = error && typeof error === "object"
    ? error as { message?: unknown; code?: unknown; response?: { status?: unknown; data?: Record<string, unknown> } }
    : {};
  const data = value.response?.data;
  const code = value.response?.status === 401
    ? "AUTH_SESSION_EXPIRED"
    : typeof data?.code === "string"
    ? data.code
    : typeof value.code === "string" ? value.code : undefined;
  const safeMessages: Record<string, string> = {
    ADVISOR_DAILY_LIMIT: "Your daily advisor message allowance has been reached.",
    ADVISOR_PROVIDER_UNAVAILABLE: "The advisor service is temporarily unavailable.",
    ADVISOR_PERSISTENCE_UNAVAILABLE: "The response could not be saved yet.",
    ADVISOR_IDEMPOTENCY_CONFLICT: "This request key was already used for a different message.",
    ADVISOR_CONVERSATION_NOT_FOUND: "This conversation is no longer available.",
    ADVISOR_STILL_PROCESSING: "The request is still processing.",
    AUTH_SESSION_EXPIRED: "Your sign-in session has expired. Sign in again, then retry this same request.",
    ECONNABORTED: "No confirmation arrived before the request timed out.",
    ERR_NETWORK: "The network connection was interrupted.",
  };
  const message = code && safeMessages[code]
    ? safeMessages[code]
    : "The advisor could not confirm this message. Retry to safely check the same request.";
  return {
    errorCode: code,
    errorMessage: message,
    canRetry: code !== "ADVISOR_IDEMPOTENCY_CONFLICT" && code !== "ADVISOR_CONVERSATION_NOT_FOUND",
    resetsAt: typeof data?.resetsAt === "string" ? data.resetsAt : undefined,
    used: typeof data?.used === "number" ? data.used : undefined,
    limit: typeof data?.limit === "number" ? data.limit : undefined,
  };
}

export function useAdvisorHistory() {
  const { user } = useAuth();
  const userId = user?.userId ?? "";
  return useInfiniteQuery({
    queryKey: advisorConversationKeys.list(userId),
    queryFn: ({ pageParam }) => advisorApi.listAdvisorConversations(PAGE_SIZE, pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage) =>
      lastPage.offset + lastPage.conversations.length < lastPage.total
        ? lastPage.offset + lastPage.limit
        : undefined,
    enabled: Boolean(userId),
    staleTime: 15_000,
  });
}

export function useAdvisorConversation(conversationId: string | null) {
  return useQuery({
    queryKey: advisorConversationKeys.detail(conversationId ?? "none"),
    queryFn: () => advisorApi.getAdvisorConversation(conversationId!),
    enabled: Boolean(conversationId),
    staleTime: 0,
  });
}

export function useAdvisorWorkspace() {
  const { user } = useAuth();
  const userId = user?.userId ?? "";
  const queryClient = useQueryClient();
  const activeKey = advisorConversationKeys.active(userId);
  const pendingKey = advisorConversationKeys.pending(userId);
  const usageKey = advisorConversationKeys.usage(userId);
  const [isRecoveringPending, setIsRecoveringPending] = useState(false);
  const [pendingRecoveryMessage, setPendingRecoveryMessage] = useState<string | null>(null);
  const [canCheckPendingRecovery, setCanCheckPendingRecovery] = useState(false);
  const activeQuery = useQuery<string | null>({
    queryKey: activeKey,
    queryFn: async () => null,
    enabled: false,
    initialData: () => readActiveConversationId(userId),
    staleTime: Infinity,
    gcTime: Infinity,
  });
  const pendingQuery = useQuery<PendingAdvisorRequest | null>({
    queryKey: pendingKey,
    queryFn: async () => null,
    enabled: false,
    initialData: null,
    staleTime: Infinity,
    gcTime: Infinity,
  });

  const setActiveConversationId = useCallback((conversationId: string | null) => {
    queryClient.setQueryData(activeKey, conversationId);
    writeActiveConversationId(userId, conversationId);
  }, [activeKey, queryClient, userId]);

  const reconcilePendingRequest = useCallback(async () => {
    const reference = readPendingReference(userId);
    if (!reference || !userId) {
      setPendingRecoveryMessage(null);
      setCanCheckPendingRecovery(false);
      return;
    }

    setIsRecoveringPending(true);
    setPendingRecoveryMessage(null);
    setCanCheckPendingRecovery(true);
    try {
      let detail = await advisorApi.getAdvisorConversation(reference.conversationId, 100, 0);
      if (detail.totalMessages > detail.messages.length) {
        const tailOffset = Math.max(0, detail.totalMessages - 100);
        if (tailOffset > 0) {
          detail = await advisorApi.getAdvisorConversation(reference.conversationId, 100, tailOffset);
        }
      }
      queryClient.setQueryData(advisorConversationKeys.detail(reference.conversationId), detail);

      const userMessage = detail.messages.find((message) =>
        message.role === "user" && message.requestId === reference.requestId
      );
      if (!userMessage) {
        setPendingRecoveryMessage("The saved history does not show this request yet. It remains held with its original key; check again before sending another message.");
        const current = queryClient.getQueryData<PendingAdvisorRequest | null>(pendingKey);
        if (current) {
          queryClient.setQueryData(pendingKey, {
            ...current,
            canRetry: false,
            errorMessage: "The saved history does not show this request yet. It remains held with its original key and will not be resent automatically.",
          });
        }
        return;
      }

      const assistantMessage = detail.messages.find((message) =>
        message.role === "assistant" && message.requestId === reference.requestId
      );
      if (userMessage.status === "completed" && assistantMessage) {
        clearPendingReference(userId);
        queryClient.setQueryData(pendingKey, null);
        setPendingRecoveryMessage(null);
        setCanCheckPendingRecovery(false);
        await queryClient.invalidateQueries({ queryKey: advisorConversationKeys.list(userId) });
        return;
      }

      const dailyLimitFailure = userMessage.failureCode === "daily_limit_reached";

      queryClient.setQueryData(pendingKey, {
        conversationId: reference.conversationId,
        requestId: reference.requestId,
        message: userMessage.content,
        state: "retryable",
        ...(userMessage.status === "processing"
          ? { errorCode: "ADVISOR_STILL_PROCESSING", errorMessage: "The saved request is still processing." }
          : dailyLimitFailure
            ? { errorCode: "ADVISOR_DAILY_LIMIT", errorMessage: "Your daily advisor message allowance has been reached.", resetsAt: userMessage.resetsAt }
            : { errorCode: "ADVISOR_PROVIDER_UNAVAILABLE", errorMessage: "The saved request did not complete. Retrying reuses the same request key." }),
      } satisfies PendingAdvisorRequest);
    } catch (error) {
      const details = safeMutationError(error);
      if (details.errorCode === "ADVISOR_CONVERSATION_NOT_FOUND") {
        clearPendingReference(userId);
        queryClient.setQueryData(pendingKey, null);
        setActiveConversationId(null);
        setPendingRecoveryMessage("The saved conversation is no longer available, so its message cannot be recovered. Start a new conversation to continue.");
        setCanCheckPendingRecovery(false);
      } else {
        setPendingRecoveryMessage("We could not check the saved request. Retry the check before sending another message.");
        setCanCheckPendingRecovery(true);
      }
    } finally {
      setIsRecoveringPending(false);
    }
  }, [pendingKey, queryClient, setActiveConversationId, userId]);

  useEffect(() => {
    if (!userId || queryClient.getQueryData<PendingAdvisorRequest | null>(pendingKey)) return;
    if (readPendingReference(userId)) void reconcilePendingRequest();
  }, [pendingKey, queryClient, reconcilePendingRequest, userId]);

  const createMutation = useMutation({
    mutationFn: advisorApi.createAdvisorConversation,
    onSuccess: (conversation) => {
      setActiveConversationId(conversation.id);
      queryClient.setQueryData(advisorConversationKeys.detail(conversation.id), {
        conversation,
        messages: [],
        totalMessages: 0,
        limit: 100,
        offset: 0,
      } satisfies advisorApi.AdvisorConversationDetail);
      void queryClient.invalidateQueries({ queryKey: advisorConversationKeys.list(userId) });
    },
  });

  const sendMutation = useMutation({
    mutationFn: sendUntilComplete,
    onSuccess: async (result, input) => {
      clearPendingReference(userId);
      queryClient.setQueryData(pendingKey, null);
      setPendingRecoveryMessage(null);
      if (result.status === "complete" && result.usage) {
        queryClient.setQueryData(usageKey, result.usage);
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: advisorConversationKeys.detail(input.conversationId) }),
        queryClient.invalidateQueries({ queryKey: advisorConversationKeys.list(userId) }),
      ]);
    },
    onError: (error, input) => {
      queryClient.setQueryData(pendingKey, {
        ...input,
        state: "retryable",
        ...safeMutationError(error),
      } satisfies PendingAdvisorRequest);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: advisorApi.deleteAdvisorConversation,
    onSuccess: async (_result, conversationId) => {
      const pending = queryClient.getQueryData<PendingAdvisorRequest | null>(pendingKey);
      const reference = readPendingReference(userId);
      if (pending?.conversationId === conversationId || reference?.conversationId === conversationId) {
        clearPendingReference(userId);
        queryClient.setQueryData(pendingKey, null);
        setPendingRecoveryMessage(null);
      }
      if (queryClient.getQueryData<string | null>(activeKey) === conversationId) {
        setActiveConversationId(null);
      }
      queryClient.removeQueries({ queryKey: advisorConversationKeys.detail(conversationId) });
      await queryClient.invalidateQueries({ queryKey: advisorConversationKeys.list(userId) });
    },
  });

  const beginMessage = useCallback((conversationId: string, message: string) => {
    const normalizedMessage = message.trim();
    if (!normalizedMessage || !conversationId || queryClient.getQueryData<PendingAdvisorRequest | null>(pendingKey) || readPendingReference(userId)) {
      return Promise.reject(new Error("A message is already waiting to be resolved, or the message is empty."));
    }
    const input = { conversationId, message: normalizedMessage, requestId: createRequestId() };
    if (!writePendingReference(userId, { conversationId, requestId: input.requestId })) {
      return Promise.reject(new Error("This browser cannot safely retain an Advisor retry marker. Enable tab storage before sending."));
    }
    setPendingRecoveryMessage(null);
    setCanCheckPendingRecovery(false);
    queryClient.setQueryData(pendingKey, { ...input, state: "sending" } satisfies PendingAdvisorRequest);
    return sendMutation.mutateAsync(input);
  }, [pendingKey, queryClient, sendMutation, userId]);

  const retryPendingMessage = useCallback(() => {
    const pending = queryClient.getQueryData<PendingAdvisorRequest | null>(pendingKey);
    if (!pending || pending.state === "sending") return Promise.reject(new Error("There is no retryable advisor request."));
    queryClient.setQueryData(pendingKey, { ...pending, state: "sending" });
    return sendMutation.mutateAsync({
      conversationId: pending.conversationId,
      message: pending.message,
      requestId: pending.requestId,
    });
  }, [pendingKey, queryClient, sendMutation]);

  const clearPendingRequest = useCallback(() => {
    clearPendingReference(userId);
    queryClient.setQueryData(pendingKey, null);
    setPendingRecoveryMessage(null);
    setCanCheckPendingRecovery(false);
  }, [pendingKey, queryClient, userId]);

  const usageQuery = useQuery<advisorApi.AdvisorUsage | null>({
    queryKey: usageKey,
    queryFn: async () => null,
    enabled: false,
    initialData: null,
    staleTime: Infinity,
    gcTime: Infinity,
  });

  return {
    userId,
    activeConversationId: activeQuery.data ?? null,
    setActiveConversationId,
    pendingRequest: pendingQuery.data ?? null,
    isRecoveringPending,
    pendingRecoveryMessage,
    canCheckPendingRecovery,
    reconcilePendingRequest,
    usage: usageQuery.data ?? null,
    createConversation: createMutation,
    deleteConversation: deleteMutation,
    beginMessage,
    retryPendingMessage,
    clearPendingRequest,
  };
}
