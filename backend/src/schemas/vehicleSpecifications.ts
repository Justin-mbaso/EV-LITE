import { z } from "zod";

const optionalText = z.string().trim().min(1).max(120).optional();

export const vehicleSpecificationLookupSchema = z.object({
  make: z.string().trim().min(1).max(100),
  model: z.string().trim().min(1).max(100),
  year: z.coerce.number().int().min(1900).max(2100),
  trim: optionalText,
  drivetrain: optionalText,
  batteryConfiguration: optionalText,
  market: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/).optional(),
}).strict();

export const vehicleSpecificationVariantIdSchema = z.string().regex(/^[a-f\d]{24}$/i);

export type VehicleSpecificationLookup = z.infer<typeof vehicleSpecificationLookupSchema>;
