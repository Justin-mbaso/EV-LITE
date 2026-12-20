import mongoose from "mongoose";
import { AdvisorConversation } from "../../models/AdvisorConversation.js";
import { AdvisorDailyUsage } from "../../models/AdvisorDailyUsage.js";
import { AdvisorMessage } from "../../models/AdvisorMessage.js";
import type {
  AdvisorConversationRecord,
  AdvisorMessageRecord,
  AdvisorPage,
  AdvisorRepository,
  AdvisorUsageReservation,
  NewAssistantMessage,
  NewUserMessage,
} from "./advisorTypes.js";

function toConversation(value: any): AdvisorConversationRecord {
  return {
    id: value._id.toString(),
    userId: value.userId,
    title: value.title,
    status: value.status,
    nextSequence: value.nextSequence,
    lastMessageAt: value.lastMessageAt,
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
  };
}

function toMessage(value: any): AdvisorMessageRecord {
  return {
    id: value._id.toString(),
    conversationId: value.conversationId.toString(),
    userId: value.userId,
    role: value.role,
    roleOrder: value.roleOrder,
    sequence: value.sequence,
    content: value.content,
    requestId: value.requestId,
    requestFingerprint: value.requestFingerprint,
    status: value.status,
    usageDate: value.usageDate,
    leaseExpiresAt: value.leaseExpiresAt,
    failureCode: value.failureCode,
    contextIdentifiers: value.contextIdentifiers,
    providerModel: value.providerModel,
    usage: value.usage,
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
  };
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    error !== null &&
    typeof error === "object" &&
    (error as { code?: unknown }).code === 11000
  );
}

export class MongoAdvisorRepository implements AdvisorRepository {
  async createConversation(userId: string): Promise<AdvisorConversationRecord> {
    const conversation = await AdvisorConversation.create({ userId });
    return toConversation(conversation);
  }

  async listConversations(
    userId: string,
    limit: number,
    offset: number
  ): Promise<AdvisorPage<AdvisorConversationRecord>> {
    const filter = { userId, status: "active" };
    const [items, total] = await Promise.all([
      AdvisorConversation.find(filter)
        .sort({ updatedAt: -1, _id: -1 })
        .skip(offset)
        .limit(limit)
        .lean(),
      AdvisorConversation.countDocuments(filter),
    ]);
    return { items: items.map(toConversation), total };
  }

  async getConversation(
    userId: string,
    conversationId: string
  ): Promise<AdvisorConversationRecord | null> {
    if (!mongoose.isValidObjectId(conversationId)) return null;
    const conversation = await AdvisorConversation.findOne({
      _id: conversationId,
      userId,
      status: "active",
    }).lean();
    return conversation ? toConversation(conversation) : null;
  }

  async listMessages(
    userId: string,
    conversationId: string,
    limit: number,
    offset: number
  ): Promise<AdvisorPage<AdvisorMessageRecord>> {
    const filter = { userId, conversationId };
    const [items, total] = await Promise.all([
      AdvisorMessage.find(filter)
        .sort({ sequence: 1, roleOrder: 1 })
        .skip(offset)
        .limit(limit)
        .lean(),
      AdvisorMessage.countDocuments(filter),
    ]);
    return { items: items.map(toMessage), total };
  }

  async deleteConversation(
    userId: string,
    conversationId: string
  ): Promise<boolean> {
    if (!mongoose.isValidObjectId(conversationId)) return false;
    const filter = { _id: conversationId, userId };
    const marked = await AdvisorConversation.findOneAndUpdate(
      { ...filter, status: "active" },
      { $set: { status: "deleting" } },
      { new: true }
    );
    const pendingDelete =
      marked || (await AdvisorConversation.findOne({ ...filter, status: "deleting" }));
    if (!pendingDelete) return false;

    await AdvisorMessage.deleteMany({ userId, conversationId });
    await AdvisorConversation.deleteOne({ ...filter, status: "deleting" });
    return true;
  }

  async findUserRequest(
    userId: string,
    requestId: string
  ): Promise<AdvisorMessageRecord | null> {
    const message = await AdvisorMessage.findOne({
      userId,
      role: "user",
      requestId,
    })
      .select("+requestFingerprint")
      .lean();
    return message ? toMessage(message) : null;
  }

  async createUserRequest(input: NewUserMessage): Promise<AdvisorMessageRecord> {
    const conversation = await AdvisorConversation.findOneAndUpdate(
      {
        _id: input.conversationId,
        userId: input.userId,
        status: "active",
      },
      { $inc: { nextSequence: 1 }, $set: { updatedAt: new Date() } },
      { new: true }
    ).lean();
    if (!conversation) {
      throw new Error("Advisor conversation not found");
    }

    const message = await AdvisorMessage.create({
      conversationId: conversation._id,
      userId: input.userId,
      role: "user",
      roleOrder: 0,
      sequence: conversation.nextSequence,
      content: input.content,
      requestId: input.requestId,
      requestFingerprint: input.requestFingerprint,
      status: "processing",
      usageDate: input.usageDate,
      leaseExpiresAt: input.leaseExpiresAt,
      contextIdentifiers: input.contextIdentifiers,
    });
    return toMessage(message);
  }

  async claimRetry(
    userId: string,
    requestId: string,
    requestFingerprint: string,
    now: Date,
    leaseExpiresAt: Date
  ): Promise<AdvisorMessageRecord | null> {
    const message = await AdvisorMessage.findOneAndUpdate(
      {
        userId,
        role: "user",
        requestId,
        requestFingerprint,
        $or: [
          { status: "failed" },
          { status: "processing", leaseExpiresAt: { $lte: now } },
        ],
      },
      {
        $set: { status: "processing", leaseExpiresAt },
        $unset: { failureCode: "" },
      },
      { new: true }
    )
      .select("+requestFingerprint")
      .lean();
    return message ? toMessage(message) : null;
  }

  async getAssistantRequest(
    userId: string,
    conversationId: string,
    requestId: string
  ): Promise<AdvisorMessageRecord | null> {
    const message = await AdvisorMessage.findOne({
      userId,
      conversationId,
      role: "assistant",
      requestId,
      status: "completed",
    }).lean();
    return message ? toMessage(message) : null;
  }

  async getRecentCompletedHistory(
    userId: string,
    conversationId: string,
    maxTurns: number
  ): Promise<Array<{ role: "user" | "assistant"; content: string }>> {
    const userMessages = await AdvisorMessage.find({
      userId,
      conversationId,
      role: "user",
      status: "completed",
    })
      .sort({ sequence: -1 })
      .limit(maxTurns)
      .lean();
    const requestIds = userMessages
      .map((message) => message.requestId)
      .filter((value): value is string => Boolean(value));
    if (requestIds.length === 0) return [];

    const assistantMessages = await AdvisorMessage.find({
      userId,
      conversationId,
      role: "assistant",
      status: "completed",
      requestId: { $in: requestIds },
    }).lean();
    const assistantByRequest = new Map(
      assistantMessages.map((message) => [message.requestId, message])
    );
    const completeTurns = userMessages
      .filter((message) => message.requestId && assistantByRequest.has(message.requestId))
      .map((message) => {
        const assistant = assistantByRequest.get(message.requestId!);
        return assistant
          ? {
              user: { role: "user" as const, content: message.content },
              assistant: { role: "assistant" as const, content: assistant.content },
            }
          : undefined;
      });
    return completeTurns
      .filter((turn): turn is NonNullable<typeof turn> => Boolean(turn))
      .reverse()
      .flatMap((turn) => [turn.user, turn.assistant]);
  }

  async createAssistantMessage(
    input: NewAssistantMessage
  ): Promise<AdvisorMessageRecord> {
    const message = await AdvisorMessage.create({
      conversationId: input.conversationId,
      userId: input.userId,
      role: "assistant",
      roleOrder: 1,
      sequence: input.sequence,
      content: input.content,
      requestId: input.requestId,
      status: "completed",
      providerModel: input.providerModel,
      usage: input.usage,
    });
    return toMessage(message);
  }

  async completeUserRequest(
    userId: string,
    requestId: string,
    completedAt: Date
  ): Promise<AdvisorMessageRecord> {
    const message = await AdvisorMessage.findOneAndUpdate(
      { userId, role: "user", requestId, status: "processing" },
      {
        $set: { status: "completed", updatedAt: completedAt },
        $unset: { leaseExpiresAt: "", failureCode: "" },
      },
      { new: true }
    ).lean();
    if (!message) throw new Error("Advisor request could not be completed");
    await AdvisorConversation.updateOne(
      { _id: message.conversationId, userId, status: "active" },
      { $set: { lastMessageAt: completedAt, updatedAt: completedAt } }
    );
    return toMessage(message);
  }

  async failUserRequest(
    userId: string,
    requestId: string,
    failureCode: string
  ): Promise<void> {
    await AdvisorMessage.updateOne(
      { userId, role: "user", requestId, status: "processing" },
      {
        $set: { status: "failed", failureCode },
        $unset: { leaseExpiresAt: "" },
      }
    );
  }

  async removePendingUserRequest(
    userId: string,
    requestId: string
  ): Promise<void> {
    await AdvisorMessage.deleteOne({
      userId,
      role: "user",
      requestId,
      status: "processing",
    });
  }

  async updateRequestUsageDate(
    userId: string,
    requestId: string,
    dateKey: string
  ): Promise<void> {
    await AdvisorMessage.updateOne(
      { userId, role: "user", requestId, status: { $ne: "completed" } },
      { $set: { usageDate: dateKey } }
    );
  }

  async reserveDailyUsage(
    userId: string,
    dateKey: string,
    requestId: string,
    limit: number
  ): Promise<AdvisorUsageReservation> {
    try {
      await AdvisorDailyUsage.updateOne(
        { userId, dateKey },
        { $setOnInsert: { userId, dateKey, used: 0, requestIds: [] } },
        { upsert: true }
      );
    } catch (error) {
      if (!isDuplicateKeyError(error)) throw error;
    }

    const reserved = await AdvisorDailyUsage.findOneAndUpdate(
      { userId, dateKey, used: { $lt: limit }, requestIds: { $ne: requestId } },
      { $inc: { used: 1 }, $addToSet: { requestIds: requestId } },
      { new: true }
    ).lean();
    if (reserved) {
      return { allowed: true, alreadyReserved: false, used: reserved.used };
    }

    const current = await AdvisorDailyUsage.findOne({ userId, dateKey }).lean();
    const alreadyReserved = Boolean(current?.requestIds.includes(requestId));
    return {
      allowed: alreadyReserved,
      alreadyReserved,
      used: current?.used ?? 0,
    };
  }

  async getDailyUsage(userId: string, dateKey: string): Promise<number> {
    const usage = await AdvisorDailyUsage.findOne({ userId, dateKey })
      .select({ used: 1 })
      .lean();
    return usage?.used ?? 0;
  }
}
