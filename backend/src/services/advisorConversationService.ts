import type {
  AdvisorConversationRecord,
  AdvisorPage,
  AdvisorRepository,
} from "./advisor/advisorTypes.js";

export class AdvisorConversationService {
  constructor(private readonly repository: AdvisorRepository) {}

  create(userId: string): Promise<AdvisorConversationRecord> {
    return this.repository.createConversation(userId);
  }

  list(
    userId: string,
    limit: number,
    offset: number
  ): Promise<AdvisorPage<AdvisorConversationRecord>> {
    return this.repository.listConversations(userId, limit, offset);
  }

  async get(
    userId: string,
    conversationId: string,
    limit: number,
    offset: number
  ) {
    const conversation = await this.repository.getConversation(
      userId,
      conversationId
    );
    if (!conversation) return null;
    const messages = await this.repository.listMessages(
      userId,
      conversationId,
      limit,
      offset
    );
    return { conversation, messages };
  }

  delete(userId: string, conversationId: string): Promise<boolean> {
    return this.repository.deleteConversation(userId, conversationId);
  }
}
