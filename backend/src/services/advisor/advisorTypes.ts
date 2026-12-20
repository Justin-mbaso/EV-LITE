export type AdvisorRole = "user" | "assistant";
export type AdvisorRequestStatus = "processing" | "failed" | "completed";

export interface AdvisorConversationRecord {
  id: string;
  userId: string;
  title: string;
  status: "active" | "deleting";
  nextSequence: number;
  lastMessageAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface AdvisorMessageRecord {
  id: string;
  conversationId: string;
  userId: string;
  role: AdvisorRole;
  roleOrder: number;
  sequence: number;
  content: string;
  requestId?: string;
  requestFingerprint?: string;
  status?: AdvisorRequestStatus;
  usageDate?: string;
  leaseExpiresAt?: Date;
  failureCode?: string;
  contextIdentifiers?: { vehicleId?: string };
  providerModel?: string;
  usage?: {
    promptTokens?: number;
    completionTokens?: number;
    totalTokens?: number;
  };
  createdAt: Date;
  updatedAt: Date;
}

export interface NewUserMessage {
  conversationId: string;
  userId: string;
  content: string;
  requestId: string;
  requestFingerprint: string;
  usageDate: string;
  leaseExpiresAt: Date;
  contextIdentifiers?: { vehicleId?: string };
}

export interface NewAssistantMessage {
  conversationId: string;
  userId: string;
  sequence: number;
  content: string;
  requestId: string;
  providerModel: string;
  usage?: {
    promptTokens?: number;
    completionTokens?: number;
    totalTokens?: number;
  };
}

export interface AdvisorUsageReservation {
  allowed: boolean;
  alreadyReserved: boolean;
  used: number;
}

export interface AdvisorPage<T> {
  items: T[];
  total: number;
}

export interface AdvisorRepository {
  createConversation(userId: string): Promise<AdvisorConversationRecord>;
  listConversations(
    userId: string,
    limit: number,
    offset: number
  ): Promise<AdvisorPage<AdvisorConversationRecord>>;
  getConversation(
    userId: string,
    conversationId: string
  ): Promise<AdvisorConversationRecord | null>;
  listMessages(
    userId: string,
    conversationId: string,
    limit: number,
    offset: number
  ): Promise<AdvisorPage<AdvisorMessageRecord>>;
  deleteConversation(userId: string, conversationId: string): Promise<boolean>;
  findUserRequest(
    userId: string,
    requestId: string
  ): Promise<AdvisorMessageRecord | null>;
  createUserRequest(input: NewUserMessage): Promise<AdvisorMessageRecord>;
  claimRetry(
    userId: string,
    requestId: string,
    requestFingerprint: string,
    now: Date,
    leaseExpiresAt: Date
  ): Promise<AdvisorMessageRecord | null>;
  getAssistantRequest(
    userId: string,
    conversationId: string,
    requestId: string
  ): Promise<AdvisorMessageRecord | null>;
  getRecentCompletedHistory(
    userId: string,
    conversationId: string,
    maxTurns: number
  ): Promise<Array<{ role: AdvisorRole; content: string }>>;
  createAssistantMessage(input: NewAssistantMessage): Promise<AdvisorMessageRecord>;
  completeUserRequest(
    userId: string,
    requestId: string,
    completedAt: Date
  ): Promise<AdvisorMessageRecord>;
  failUserRequest(
    userId: string,
    requestId: string,
    failureCode: string
  ): Promise<void>;
  removePendingUserRequest(userId: string, requestId: string): Promise<void>;
  updateRequestUsageDate(
    userId: string,
    requestId: string,
    dateKey: string
  ): Promise<void>;
  reserveDailyUsage(
    userId: string,
    dateKey: string,
    requestId: string,
    limit: number
  ): Promise<AdvisorUsageReservation>;
  getDailyUsage(userId: string, dateKey: string): Promise<number>;
}
