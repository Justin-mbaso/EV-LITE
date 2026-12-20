import { useEffect, useMemo, useRef, useState, type FormEvent, type MouseEvent } from "react";
import { AlertCircle, ArrowDown, ArrowUpRight, BatteryCharging, Bot, ChevronDown, Clock3, Loader2, MessageCircle, Plus, RefreshCw, Send, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useAdvisorConversation, useAdvisorHistory, useAdvisorWorkspace } from "@/services/hooks/advisorConversations";
import type { AdvisorConversation, AdvisorMessage } from "@/services/api/modules/advisorConversations";
import { AdvisorMessageContent } from "@/components/advisor/advisorMessageContent";
import { usePrimaryVehicle } from "@/services/hooks/vehicles";

const generalSuggestedQuestions = [
  "How can I prepare for a longer EV trip?",
  "What is the difference between AC and DC charging?",
  "What should I check before relying on a public charging listing?",
  "How can I compare charging connector labels?",
];

function safeDateLabel(value: string | null | undefined): string {
  if (!value) return "No messages yet";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Previous conversation"
    : new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(date);
}

function conversationTitle(conversation: AdvisorConversation): string {
  return conversation.title?.trim() || "EV-LITE conversation";
}

function ConversationHistory({
  selectedId,
  onSelect,
  onNew,
  onDelete,
  compact = false,
}: {
  selectedId: string | null;
  onSelect: (id: string) => void;
  onNew: () => void;
  onDelete: (event: MouseEvent, id: string) => void;
  compact?: boolean;
}) {
  const history = useAdvisorHistory();
  const workspace = useAdvisorWorkspace();
  const conversations = useMemo(
    () => history.data?.pages.flatMap((page) => page.conversations) ?? [],
    [history.data]
  );

  return (
    <section className={`flex min-h-0 flex-col ${compact ? "rounded-xl border border-slate-200 bg-white" : "border-r border-slate-200 bg-slate-50/80"}`} aria-label="Conversation history">
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-ev-navy">Conversations</h2>
          <p className="text-xs text-slate-500">Your saved advisor history</p>
        </div>
        <Button type="button" size="sm" variant="outline" onClick={onNew} disabled={workspace.createConversation.isPending || Boolean(workspace.pendingRequest)} aria-label="New conversation">
          {workspace.createConversation.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Plus className="size-4" aria-hidden="true" />}
          <span className="hidden sm:inline">New</span>
        </Button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {history.isPending ? (
          <p role="status" className="flex items-center gap-2 px-3 py-4 text-sm text-slate-500"><Loader2 className="size-4 animate-spin" aria-hidden="true" />Loading history…</p>
        ) : history.isError ? (
          <div role="alert" className="m-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
            <p>Conversation history could not be loaded.</p>
            <Button type="button" variant="outline" size="sm" className="mt-2" onClick={() => void history.refetch()} disabled={history.isFetching}>Retry</Button>
          </div>
        ) : conversations.length === 0 ? (
          <p className="px-3 py-4 text-sm leading-5 text-slate-500">Your conversations will appear here.</p>
        ) : (
          <ul className="space-y-1">
            {conversations.map((conversation) => (
              <li key={conversation.id}>
                <div className={`flex items-center gap-1 rounded-lg pr-1 ${selectedId === conversation.id ? "bg-white shadow-sm ring-1 ring-slate-200" : "hover:bg-white"}`}>
                  <button
                    type="button"
                    onClick={() => onSelect(conversation.id)}
                    aria-current={selectedId === conversation.id ? "true" : undefined}
                    className="min-w-0 flex-1 rounded-lg px-3 py-2.5 text-left text-slate-600 transition-colors hover:text-ev-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ev-green"
                  >
                    <span className="block truncate text-sm font-medium">{conversationTitle(conversation)}</span>
                    <span className="mt-0.5 flex items-center gap-1 text-xs text-slate-500"><Clock3 className="size-3" aria-hidden="true" />{safeDateLabel(conversation.lastMessageAt ?? conversation.updatedAt)}</span>
                  </button>
                  <button type="button" onClick={(event) => onDelete(event, conversation.id)} className="flex size-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500" aria-label={`Delete ${conversationTitle(conversation)}`} disabled={workspace.deleteConversation.isPending || workspace.pendingRequest?.conversationId === conversation.id}>
                    <Trash2 className="size-3.5" aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
        {history.hasNextPage && (
          <Button type="button" variant="ghost" className="mt-2 w-full text-xs" onClick={() => void history.fetchNextPage()} disabled={history.isFetchingNextPage}>
            {history.isFetchingNextPage ? <Loader2 className="size-3 animate-spin" aria-hidden="true" /> : <ArrowDown className="size-3" aria-hidden="true" />}
            Load more
          </Button>
        )}
      </div>
    </section>
  );
}

function MessageBubble({ message }: { message: AdvisorMessage }) {
  const isUser = message.role === "user";
  return (
    <article className={`flex items-start gap-2.5 ${isUser ? "flex-row-reverse" : ""}`}>
      <span className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full ${isUser ? "bg-ev-navy text-white" : "bg-emerald-50 text-ev-green"}`} aria-hidden="true">
        {isUser ? <span className="text-[10px] font-bold">You</span> : <Bot className="size-4" />}
      </span>
      <div className={`min-w-0 max-w-[88%] rounded-2xl px-4 py-3 ${isUser ? "rounded-tr-sm bg-ev-navy text-white" : "rounded-tl-sm border border-slate-200 bg-white text-slate-700 shadow-sm"}`}>
        {!isUser && <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-ev-green">EV-LITE Advisor</p>}
        <AdvisorMessageContent content={message.content} />
        {isUser && message.status && message.status !== "completed" && (
          <p className="mt-2 flex items-center justify-end gap-1 text-[11px] text-white/70">
            {message.status === "pending" ? <Loader2 className="size-3 animate-spin" aria-hidden="true" /> : <AlertCircle className="size-3" aria-hidden="true" />}
            {message.status === "pending" ? "Sending" : message.status === "failed" ? "Needs retry" : message.status}
          </p>
        )}
      </div>
    </article>
  );
}

function ErrorNotice({ pending, onRetry, onReconcile, onMoveToNewConversation }: {
  pending: ReturnType<typeof useAdvisorWorkspace>["pendingRequest"];
  onRetry: () => void;
  onReconcile: () => void;
  onMoveToNewConversation: () => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  const isLimit = pending?.errorCode === "ADVISOR_DAILY_LIMIT";
  const isConflict = pending?.errorCode === "ADVISOR_IDEMPOTENCY_CONFLICT";
  const isConversationMissing = pending?.errorCode === "ADVISOR_CONVERSATION_NOT_FOUND";
  const resetAtMs = pending?.resetsAt ? Date.parse(pending.resetsAt) : Number.NaN;
  const waitingForReset = isLimit && Number.isFinite(resetAtMs) && resetAtMs > now;
  useEffect(() => {
    if (!waitingForReset) return;
    const timeout = window.setTimeout(() => setNow(Date.now()), Math.min(resetAtMs - now, 2_147_000_000));
    return () => window.clearTimeout(timeout);
  }, [now, resetAtMs, waitingForReset]);
  if (!pending || pending.state !== "retryable") return null;
  return (
    <div className="mx-4 mb-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950" role="alert">
      <p className="font-semibold">{isLimit ? "Daily message allowance reached" : "This message needs attention"}</p>
      <p className="mt-1 leading-5">{isLimit
        ? `The daily limit${pending.used != null && pending.limit != null ? ` (${pending.used} of ${pending.limit})` : ""} has been reached. ${pending.resetsAt ? `It resets ${new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(pending.resetsAt))}.` : "Try again after the daily reset."}`
        : isConversationMissing
          ? `${pending.errorMessage ?? "This conversation is no longer available."} Your message is retained below. Moving it to a new conversation will require a separate send.`
          : isConflict
            ? `${pending.errorMessage ?? "The request key is associated with different content."} Check the saved conversation before taking another action.`
            : `${pending.errorMessage ?? "The request did not return a confirmed result."} Retrying reuses the same message and request key.`}</p>
      {(isConflict || isConversationMissing) && <p className="mt-2 rounded-lg bg-white/80 p-2 text-xs leading-5 text-slate-700">{pending.message}</p>}
      {pending.errorCode === "AUTH_SESSION_EXPIRED" && <p className="mt-2"><Link className="font-semibold underline" to="/auth/sign-in">Sign in again</Link> to continue.</p>}
      <div className="mt-2 flex flex-wrap gap-2">
        {pending.canRetry !== false && <Button type="button" size="sm" onClick={onRetry} disabled={waitingForReset} className="bg-ev-navy text-white hover:bg-slate-800"><RefreshCw className="size-3.5" aria-hidden="true" />{waitingForReset ? "Available after reset" : "Retry same request"}</Button>}
        {isConflict && <Button type="button" size="sm" variant="outline" onClick={onReconcile}>Check saved conversation</Button>}
        {isConversationMissing && <Button type="button" size="sm" variant="outline" onClick={onMoveToNewConversation}>Use draft in a new conversation</Button>}
      </div>
    </div>
  );
}

export function AdvisorConversationExperience({ variant = "full", onOpenFullPage }: {
  variant?: "full" | "compact";
  onOpenFullPage?: () => void;
}) {
  const compact = variant === "compact";
  const workspace = useAdvisorWorkspace();
  const history = useAdvisorHistory();
  const primaryVehicleQuery = usePrimaryVehicle(workspace.userId);
  const activeId = workspace.activeConversationId;
  const conversationQuery = useAdvisorConversation(activeId);
  const [draft, setDraft] = useState("");
  const [showHistory, setShowHistory] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const messages = conversationQuery.data?.messages.filter((message) => message.role !== "system") ?? [];
  const activeConversation = useMemo(() =>
    history.data?.pages.flatMap((page) => page.conversations).find((conversation) => conversation.id === activeId),
  [activeId, history.data]);
  const pending = workspace.pendingRequest;
  const isSending = pending?.state === "sending";
  const isPendingForActive = Boolean(pending && pending.conversationId === activeId);
  const pendingMessageIsInHistory = Boolean(isPendingForActive && messages.some((message) => message.requestId === pending?.requestId));
  const suggestedQuestions = primaryVehicleQuery.data
    ? [
        "What can you tell me about my saved vehicle?",
        "Check its connector compatibility with a listed charging station.",
        "How could I estimate charging cost using a station's listed rate?",
        "What is the difference between AC and DC charging?",
      ]
    : generalSuggestedQuestions;

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, isSending, activeId]);

  const startNewConversation = async () => {
    try {
      await workspace.createConversation.mutateAsync();
      setDraft("");
      setShowHistory(false);
    } catch {
      // The mutation error is shown below without exposing request details.
    }
  };

  const submitMessage = async (rawMessage: string) => {
    const message = rawMessage.trim();
    if (!message || pending) return;
    let conversationId = activeId;
    try {
      if (!conversationId) {
        const conversation = await workspace.createConversation.mutateAsync();
        conversationId = conversation.id;
      }
      await workspace.beginMessage(conversationId, message);
    } catch {
      // A request failure is shown through the shared pending-request state.
      if (!workspace.pendingRequest) setDraft(message);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const message = draft.trim();
    if (!message || pending) return;
    setDraft("");
    await submitMessage(message);
  };

  const retry = () => {
    void workspace.retryPendingMessage().catch(() => undefined);
  };

  const moveDraftToNewConversation = () => {
    if (!pending || pending.errorCode !== "ADVISOR_CONVERSATION_NOT_FOUND") return;
    const message = pending.message;
    workspace.clearPendingRequest();
    workspace.setActiveConversationId(null);
    setDraft(message);
  };

  const selectConversation = (id: string) => {
    workspace.setActiveConversationId(id);
    setShowHistory(false);
  };

  const deleteConversation = async (event: MouseEvent, conversationId: string) => {
    event.stopPropagation();
    if (!window.confirm("Delete this conversation and its messages? This cannot be undone.")) return;
    try {
      await workspace.deleteConversation.mutateAsync(conversationId);
    } catch {
      // The history query remains available for retry.
    }
  };

  const displayedMessages = pendingMessageIsInHistory
    ? messages
    : isPendingForActive && pending
      ? [...messages, {
          id: `pending-${pending.requestId}`,
          role: "user" as const,
          sequence: Number.MAX_SAFE_INTEGER,
          content: pending.message,
          createdAt: new Date().toISOString(),
          requestId: pending.requestId,
          status: pending.state === "sending" ? "pending" : "failed",
        }]
      : messages;

  return (
    <div className={compact ? "flex h-full min-h-0 flex-col bg-white" : "grid min-h-[560px] h-[min(760px,calc(100dvh-12rem))] min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:grid-cols-[260px_minmax(0,1fr)]"}>
      {!compact && (
        <div className="hidden min-h-0 lg:block">
          <ConversationHistory
            selectedId={activeId}
            onSelect={selectConversation}
            onNew={() => void startNewConversation()}
            onDelete={deleteConversation}
          />
        </div>
      )}

      <section className="flex min-h-0 min-w-0 flex-1 flex-col" aria-label="Smart Advisor conversation">
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-ev-green"><MessageCircle className="size-4" aria-hidden="true" /></span>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-semibold text-ev-navy">{activeConversation ? conversationTitle(activeConversation) : "A new conversation"}</h2>
              <p className="truncate text-xs text-slate-500">AI guidance · saved to your account</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <Button type="button" size="sm" variant="ghost" onClick={() => setShowHistory((shown) => !shown)} aria-expanded={showHistory} aria-label="Toggle conversation history" className={compact ? "" : "lg:hidden"}><ChevronDown className={`size-4 transition-transform ${showHistory ? "rotate-180" : ""}`} /><span>History</span></Button>
            <Button type="button" size="icon-sm" variant="ghost" onClick={() => void startNewConversation()} disabled={workspace.createConversation.isPending || Boolean(pending)} aria-label="Start a new conversation">
              {workspace.createConversation.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Plus className="size-4" aria-hidden="true" />}
            </Button>
            {compact && onOpenFullPage && (
              <Button asChild size="icon-sm" variant="ghost" aria-label="Open full Smart Advisor page">
                <Link to="/dashboard/smart-advisor" onClick={onOpenFullPage}><ArrowUpRight className="size-4" aria-hidden="true" /></Link>
              </Button>
            )}
          </div>
        </header>

        {showHistory && (
          <div className="m-3 max-h-48 shrink-0 overflow-hidden">
            <ConversationHistory selectedId={activeId} onSelect={selectConversation} onNew={() => void startNewConversation()} onDelete={deleteConversation} compact />
          </div>
        )}

        {workspace.pendingRequest && !isPendingForActive && (
          <div className="mx-4 mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950" role="status">
            <span>{workspace.pendingRequest.state === "sending" ? "A message is being resolved in another conversation." : "A message in another conversation needs a safe retry."}</span>
            <Button type="button" variant="outline" size="sm" onClick={() => selectConversation(workspace.pendingRequest!.conversationId)}>Open that conversation</Button>
          </div>
        )}

        <ScrollArea className="min-h-0 flex-1">
          <div role="log" aria-label="Conversation messages" aria-live="polite" aria-relevant="additions text" className="space-y-5 px-4 py-5 sm:px-6">
            {conversationQuery.isPending && activeId ? (
              <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500" role="status"><Loader2 className="size-4 animate-spin" aria-hidden="true" />Loading conversation…</div>
            ) : conversationQuery.isError ? (
              <div className="mx-auto max-w-md rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950" role="alert">
                <p className="font-semibold">This conversation could not be loaded.</p>
                <div className="mt-3 flex gap-2">
                  <Button type="button" size="sm" variant="outline" onClick={() => void conversationQuery.refetch()} disabled={conversationQuery.isFetching}>Retry</Button>
                  <Button type="button" size="sm" onClick={() => workspace.setActiveConversationId(null)}>Start fresh</Button>
                </div>
              </div>
            ) : displayedMessages.length ? (
              displayedMessages.map((message) => <MessageBubble key={message.id} message={message} />)
            ) : (
              <div className="mx-auto max-w-2xl py-5 sm:py-10">
                <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-emerald-50 text-ev-green"><BatteryCharging className="size-6" aria-hidden="true" /></div>
                <h3 className="mt-4 text-center text-xl font-bold tracking-tight text-ev-navy">Ask about your EV journey</h3>
                <p className="mx-auto mt-2 max-w-lg text-center text-sm leading-6 text-slate-600">Get help with your registered vehicle, listed charging stations, connector compatibility, costs and charging-time estimates.</p>
                <div className="mt-6 grid gap-2 sm:grid-cols-2">
                  {suggestedQuestions.map((question) => (
                    <button key={question} type="button" onClick={() => void submitMessage(question)} disabled={Boolean(pending)} className="rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-left text-sm leading-5 text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50/60 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ev-green">{question}</button>
                  ))}
                </div>
              </div>
            )}
            {isSending && isPendingForActive && (
              <div className="flex items-center gap-2 text-sm text-slate-500" role="status"><Loader2 className="size-4 animate-spin text-ev-green" aria-hidden="true" />Thinking through your question…</div>
            )}
            <div ref={endRef} />
          </div>
        </ScrollArea>

        {workspace.pendingRecoveryMessage && !pending && (
          <div className="mx-4 mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950" role="alert">
            <p className="min-w-0 flex-1">{workspace.pendingRecoveryMessage}</p>
            {workspace.canCheckPendingRecovery && <Button type="button" size="sm" variant="outline" disabled={workspace.isRecoveringPending} onClick={() => void workspace.reconcilePendingRequest()}>{workspace.isRecoveringPending ? "Checking…" : "Check saved request"}</Button>}
          </div>
        )}
        {isPendingForActive && <ErrorNotice pending={pending} onRetry={retry} onReconcile={() => void workspace.reconcilePendingRequest()} onMoveToNewConversation={moveDraftToNewConversation} />}
        {workspace.createConversation.isError && <p className="mx-4 mb-2 text-sm text-red-700" role="alert">A new conversation could not be created. Please retry.</p>}
        {workspace.deleteConversation.isError && <p className="mx-4 mb-2 text-sm text-red-700" role="alert">The conversation could not be deleted. Refresh history and retry.</p>}

        <footer className="shrink-0 border-t border-slate-200 bg-white px-3 py-3 sm:px-4">
          {workspace.usage ? (
            <p className="mb-2 text-center text-[11px] text-slate-500">{workspace.usage.remaining} of {workspace.usage.limit} messages remaining today · resets {new Intl.DateTimeFormat(undefined, { timeStyle: "short" }).format(new Date(workspace.usage.resetsAt))}</p>
          ) : (
            <p className="mb-2 text-center text-[11px] text-slate-500">A daily message allowance applies. Unknown vehicle or station details remain unavailable.</p>
          )}
          <form onSubmit={(event) => void handleSubmit(event)} className="flex items-end gap-2">
            <label htmlFor={compact ? "advisor-message-compact" : "advisor-message-full"} className="sr-only">Ask Smart Advisor</label>
            <textarea
              id={compact ? "advisor-message-compact" : "advisor-message-full"}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
                  event.preventDefault();
                  event.currentTarget.form?.requestSubmit();
                }
              }}
              maxLength={4000}
              rows={2}
              placeholder="Ask about charging, compatibility or your vehicle…"
              disabled={Boolean(pending) || workspace.isRecoveringPending || Boolean(workspace.pendingRecoveryMessage) || conversationQuery.isError}
              className="max-h-32 min-h-12 min-w-0 flex-1 resize-y rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm leading-5 text-ev-navy outline-none placeholder:text-slate-400 focus:border-ev-green focus:ring-2 focus:ring-emerald-100 disabled:cursor-not-allowed disabled:opacity-60"
            />
            <Button type="submit" size="icon" aria-label="Send message" disabled={!draft.trim() || Boolean(pending) || workspace.isRecoveringPending || Boolean(workspace.pendingRecoveryMessage) || conversationQuery.isError || workspace.createConversation.isPending} className="size-11 rounded-xl bg-ev-green text-white hover:bg-green-700">
              {isSending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Send className="size-4" aria-hidden="true" />}
            </Button>
          </form>
          <p className="mt-1.5 text-center text-[10px] text-slate-400">Enter adds a line · Ctrl/⌘ + Enter sends</p>
        </footer>
      </section>
    </div>
  );
}
