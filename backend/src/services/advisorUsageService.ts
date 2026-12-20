import type {
  AdvisorRepository,
  AdvisorUsageReservation,
} from "./advisor/advisorTypes.js";

export const DEFAULT_ADVISOR_DAILY_MESSAGE_LIMIT = 20;
export const MAX_ADVISOR_DAILY_MESSAGE_LIMIT = 1000;

export function getUtcDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function getNextUtcMidnight(date: Date): Date {
  const nextDay = new Date(date);
  nextDay.setUTCHours(24, 0, 0, 0);
  return nextDay;
}

export function readAdvisorDailyMessageLimit(
  value: string | undefined
): number {
  if (value === undefined || value.trim() === "") {
    return DEFAULT_ADVISOR_DAILY_MESSAGE_LIMIT;
  }
  const limit = Number(value);
  if (
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    limit > MAX_ADVISOR_DAILY_MESSAGE_LIMIT
  ) {
    throw new Error("ADVISOR_DAILY_MESSAGE_LIMIT is invalid");
  }
  return limit;
}

export class AdvisorUsageService {
  constructor(
    private readonly repository: AdvisorRepository,
    private readonly getNow: () => Date = () => new Date(),
    private readonly getConfiguredLimit: () => number = () =>
      readAdvisorDailyMessageLimit(process.env.ADVISOR_DAILY_MESSAGE_LIMIT)
  ) {}

  get limit(): number {
    return this.getConfiguredLimit();
  }

  async reserve(
    userId: string,
    dateKey: string,
    requestId: string
  ): Promise<AdvisorUsageReservation> {
    return this.repository.reserveDailyUsage(
      userId,
      dateKey,
      requestId,
      this.limit
    );
  }

  async summary(userId: string, date = this.getNow()) {
    const dateKey = getUtcDateKey(date);
    const used = await this.repository.getDailyUsage(userId, dateKey);
    const limit = this.limit;
    return {
      dateKey,
      used,
      limit,
      remaining: Math.max(0, limit - used),
      resetsAt: getNextUtcMidnight(date).toISOString(),
    };
  }
}
