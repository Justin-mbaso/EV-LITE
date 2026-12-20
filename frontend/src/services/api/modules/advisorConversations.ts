import api from "@/services/apiClient";

export type AdvisorConversation = {
  id: string;
  title: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  lastMessageAt: string | null;
};

export type AdvisorMessage = {
  id: string;
  role: "user" | "assistant" | "system";
  sequence: number;
  content: string;
  createdAt: string;
  requestId?: string;
  status?: string;
  failureCode?: "daily_limit_reached" | "advisor_unavailable";
  resetsAt?: string;
  providerModel?: string;
  usage?: { promptTokens?: number; completionTokens?: number; totalTokens?: number };
};

export type AdvisorConversationPage = {
  conversations: AdvisorConversation[];
  total: number;
  limit: number;
  offset: number;
};

export type AdvisorConversationDetail = {
  conversation: AdvisorConversation;
  messages: AdvisorMessage[];
  totalMessages: number;
  limit: number;
  offset: number;
};

export type AdvisorUsage = {
  dateKey: string;
  used: number;
  limit: number;
  remaining: number;
  resetsAt: string;
};

export type AdvisorSendResult =
  | {
      status: "complete";
      reused: boolean;
      requestId: string;
      conversation: AdvisorConversation;
      message: { user: AdvisorMessage | null; assistant: AdvisorMessage | null };
      usage?: AdvisorUsage;
    }
  | { status: "processing"; requestId: string; retryAfterMs: number };

export type AdvisorSendInput = {
  conversationId: string;
  message: string;
  requestId: string;
};

const ADVISOR_BASE = "/ai/advisor/conversations";

export async function createAdvisorConversation(): Promise<AdvisorConversation> {
  const { data } = await api.post<{ conversation: AdvisorConversation }>(ADVISOR_BASE, {});
  if (!data?.conversation?.id) throw new Error("The advisor conversation response was invalid");
  return data.conversation;
}

export async function listAdvisorConversations(
  limit = 20,
  offset = 0
): Promise<AdvisorConversationPage> {
  const { data } = await api.get<AdvisorConversationPage>(ADVISOR_BASE, {
    params: { limit, offset },
  });
  if (!data || !Array.isArray(data.conversations) || typeof data.total !== "number") {
    throw new Error("The advisor history response was invalid");
  }
  return data;
}

export async function getAdvisorConversation(
  conversationId: string,
  limit = 100,
  offset = 0
): Promise<AdvisorConversationDetail> {
  const { data } = await api.get<AdvisorConversationDetail>(
    `${ADVISOR_BASE}/${encodeURIComponent(conversationId)}`,
    { params: { limit, offset } }
  );
  if (!data?.conversation?.id || !Array.isArray(data.messages)) {
    throw new Error("The advisor conversation response was invalid");
  }
  return data;
}

export async function sendAdvisorMessage(
  input: AdvisorSendInput
): Promise<AdvisorSendResult> {
  const { data } = await api.post<AdvisorSendResult>(
    `${ADVISOR_BASE}/${encodeURIComponent(input.conversationId)}/messages`,
    { message: input.message },
    { headers: { "Idempotency-Key": input.requestId } }
  );
  if (!data || (data.status !== "complete" && data.status !== "processing")) {
    throw new Error("The advisor message response was invalid");
  }
  return data;
}

export async function deleteAdvisorConversation(conversationId: string): Promise<void> {
  const { data } = await api.delete<{ success: boolean; deleted: boolean }>(
    `${ADVISOR_BASE}/${encodeURIComponent(conversationId)}`
  );
  if (data?.success !== true || data.deleted !== true) {
    throw new Error("The advisor conversation could not be deleted");
  }
}
