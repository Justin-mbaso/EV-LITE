import { Router, type RequestHandler } from "express";
import { requireAuth } from "../../middleware/auth.js";
import {
  advisorConversationCreateSchema,
  advisorConversationIdSchema,
  advisorMessageRequestSchema,
  advisorPageQuerySchema,
  advisorRequestIdSchema,
} from "../../schemas/advisorConversation.js";
import { logger } from "../../lib/logger.js";
import { MongoAdvisorRepository } from "../../services/advisor/mongoAdvisorRepository.js";
import { AdvisorConversationService } from "../../services/advisorConversationService.js";
import { AdvisorUsageService } from "../../services/advisorUsageService.js";
import {
  AdvisorService,
  AdvisorServiceError,
  OpenAIAdvisorProvider,
  type SendAdvisorMessageResult,
} from "../../services/advisorService.js";

const repository = new MongoAdvisorRepository();
const conversations = new AdvisorConversationService(repository);
const usage = new AdvisorUsageService(repository);
const advisor = new AdvisorService(
  repository,
  usage,
  new OpenAIAdvisorProvider()
);

function safeErrorDetails(error: unknown) {
  const value =
    error !== null && typeof error === "object"
      ? (error as { name?: unknown; code?: unknown })
      : {};
  const errorName =
    typeof value.name === "string" && /^[A-Za-z][A-Za-z0-9]{0,63}$/.test(value.name)
      ? value.name
      : "UnknownError";
  const errorCode =
    typeof value.code === "string" && /^[A-Za-z0-9_.-]{1,64}$/.test(value.code)
      ? value.code
      : undefined;
  return { errorName, errorCode };
}

function sendServiceError(res: any, error: unknown) {
  if (error instanceof AdvisorServiceError) {
    return res.status(error.statusCode).json({
      error: error.message,
      code: error.code,
      ...(error.metadata ?? {}),
    });
  }
  logger.warn("[advisor.request] failed", {
    stage: "service",
    ...safeErrorDetails(error),
  });
  return res.status(500).json({
    error: "The advisor request could not be completed",
    code: "ADVISOR_INTERNAL_ERROR",
  });
}

function publicConversation(conversation: {
  id: string;
  title: string;
  status: string;
  createdAt: Date;
  updatedAt: Date;
  lastMessageAt?: Date;
}) {
  return {
    id: conversation.id,
    title: conversation.title,
    status: conversation.status,
    createdAt: conversation.createdAt,
    updatedAt: conversation.updatedAt,
    lastMessageAt: conversation.lastMessageAt ?? null,
  };
}

function publicMessage(message: {
  id: string;
  role: string;
  sequence: number;
  content: string;
  createdAt: Date;
  requestId?: string;
  status?: string;
  failureCode?: string;
  usageDate?: string;
  providerModel?: string;
  usage?: { promptTokens?: number; completionTokens?: number; totalTokens?: number };
}) {
  const usageReset = message.failureCode === "daily_limit_reached" &&
    typeof message.usageDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(message.usageDate)
    ? new Date(`${message.usageDate}T00:00:00.000Z`)
    : undefined;
  usageReset?.setUTCDate(usageReset.getUTCDate() + 1);
  return {
    id: message.id,
    role: message.role,
    sequence: message.sequence,
    content: message.content,
    createdAt: message.createdAt,
    ...(message.requestId ? { requestId: message.requestId } : {}),
    ...(message.status ? { status: message.status } : {}),
    ...(message.failureCode === "daily_limit_reached" || message.failureCode === "advisor_unavailable"
      ? { failureCode: message.failureCode }
      : {}),
    ...(usageReset && Number.isFinite(usageReset.getTime())
      ? { resetsAt: usageReset.toISOString() }
      : {}),
    ...(message.providerModel ? { providerModel: message.providerModel } : {}),
    ...(message.usage ? { usage: message.usage } : {}),
  };
}

function publicSendResult(result: SendAdvisorMessageResult) {
  if (result.status === "processing") {
    return {
      status: "processing",
      requestId: result.requestId,
      retryAfterMs: 2000,
    };
  }
  return {
    status: "complete",
    reused: result.reused,
    requestId: result.requestId,
    conversation: publicConversation(result.conversation),
    message: {
      user: result.userMessage ? publicMessage(result.userMessage) : null,
      assistant: result.assistantMessage
        ? publicMessage(result.assistantMessage)
        : null,
    },
    usage: result.usage,
  };
}

export function createAdvisorConversationsRouter(
  authentication: RequestHandler = requireAuth,
  service: {
    conversations: AdvisorConversationService;
    advisor: AdvisorService;
  } = { conversations, advisor }
) {
  const router = Router();
  router.use(authentication);

  router.post("/", async (req: any, res) => {
    const parse = advisorConversationCreateSchema.safeParse(req.body ?? {});
    if (!parse.success) {
      return res.status(400).json({
        error: "Invalid request",
        code: "ADVISOR_INVALID_REQUEST",
        details: parse.error.flatten(),
      });
    }
    try {
      const conversation = await service.conversations.create(req.user.id);
      return res.status(201).json({ conversation: publicConversation(conversation) });
    } catch (error) {
      return sendServiceError(res, error);
    }
  });

  router.get("/", async (req: any, res) => {
    const parse = advisorPageQuerySchema.safeParse(req.query);
    if (!parse.success) {
      return res.status(400).json({
        error: "Invalid query parameters",
        code: "ADVISOR_INVALID_QUERY",
        details: parse.error.flatten(),
      });
    }
    try {
      const page = await service.conversations.list(
        req.user.id,
        parse.data.limit,
        parse.data.offset
      );
      return res.json({
        conversations: page.items.map(publicConversation),
        total: page.total,
        limit: parse.data.limit,
        offset: parse.data.offset,
      });
    } catch (error) {
      return sendServiceError(res, error);
    }
  });

  router.get("/:id", async (req: any, res) => {
    const id = advisorConversationIdSchema.safeParse(req.params.id);
    const page = advisorPageQuerySchema.safeParse(req.query);
    if (!id.success || !page.success) {
      return res.status(400).json({
        error: "Invalid conversation or pagination parameters",
        code: "ADVISOR_INVALID_REQUEST",
      });
    }
    try {
      const result = await service.conversations.get(
        req.user.id,
        id.data,
        page.data.limit,
        page.data.offset
      );
      if (!result) {
        return res.status(404).json({
          error: "Conversation not found",
          code: "ADVISOR_CONVERSATION_NOT_FOUND",
        });
      }
      return res.json({
        conversation: publicConversation(result.conversation),
        messages: result.messages.items.map(publicMessage),
        totalMessages: result.messages.total,
        limit: page.data.limit,
        offset: page.data.offset,
      });
    } catch (error) {
      return sendServiceError(res, error);
    }
  });

  router.post("/:id/messages", async (req: any, res) => {
    const id = advisorConversationIdSchema.safeParse(req.params.id);
    const requestId = advisorRequestIdSchema.safeParse(
      req.get("Idempotency-Key")
    );
    const body = advisorMessageRequestSchema.safeParse(req.body);
    if (!id.success || !requestId.success || !body.success) {
      return res.status(400).json({
        error: "Invalid message request or Idempotency-Key",
        code: "ADVISOR_INVALID_REQUEST",
        ...(!body.success ? { details: body.error.flatten() } : {}),
      });
    }
    try {
      const result = await service.advisor.sendMessage(
        req.user.id,
        id.data,
        requestId.data,
        body.data
      );
      const status =
        result.status === "processing" ? 202 : result.reused ? 200 : 201;
      return res.status(status).json(publicSendResult(result));
    } catch (error) {
      return sendServiceError(res, error);
    }
  });

  router.delete("/:id", async (req: any, res) => {
    const id = advisorConversationIdSchema.safeParse(req.params.id);
    if (!id.success) {
      return res.status(400).json({
        error: "Invalid conversation ID",
        code: "ADVISOR_INVALID_CONVERSATION_ID",
      });
    }
    try {
      const deleted = await service.conversations.delete(req.user.id, id.data);
      if (!deleted) {
        return res.status(404).json({
          error: "Conversation not found",
          code: "ADVISOR_CONVERSATION_NOT_FOUND",
        });
      }
      return res.json({ success: true, deleted: true });
    } catch (error) {
      return sendServiceError(res, error);
    }
  });

  return router;
}

export const advisorConversationsRouter = createAdvisorConversationsRouter();
