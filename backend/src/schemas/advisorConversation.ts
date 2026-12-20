import { z } from "zod";

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i);

export const advisorConversationIdSchema = objectIdSchema;

export const advisorRequestIdSchema = z
  .string()
  .min(16)
  .max(128)
  .regex(/^[A-Za-z0-9_-]+$/);

export const advisorPageQuerySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(100).default(25),
    offset: z.coerce.number().int().min(0).max(10000).default(0),
  })
  .strict();

export const advisorConversationCreateSchema = z.object({}).strict();

export const advisorMessageRequestSchema = z
  .object({
    message: z.string().trim().min(1).max(4000),
    context: z
      .object({ vehicleId: objectIdSchema.optional() })
      .strict()
      .optional(),
  })
  .strict();

export type AdvisorMessageRequest = z.infer<
  typeof advisorMessageRequestSchema
>;
