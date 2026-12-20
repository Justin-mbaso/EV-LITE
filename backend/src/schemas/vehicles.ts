import { z } from "zod";
import { vinSchema } from "./carRecognition.js";
import { VEHICLE_CONNECTOR_TYPES } from "../models/Vehicle.js";

const vehicleConnectorTypeSchema = z.enum(VEHICLE_CONNECTOR_TYPES);

export const vehicleCreationIdempotencyKeySchema = z
  .string()
  .min(16)
  .max(128)
  .regex(/^[A-Za-z0-9._~-]+$/);

const vehicleDetailsSchema = z.object({
  make: z.string().trim().min(1).max(100),
  model: z.string().trim().min(1).max(100),
  year: z
    .number()
    .int()
    .min(1886)
    .max(new Date().getFullYear() + 1),
  catalogueVariantId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  trim: z.string().trim().min(1).max(100).nullable().optional(),
  vin: vinSchema.nullable().optional(),
  // Kept separate because recognition does not identify usable vs gross capacity.
  batteryCapacityKWh: z
    .number()
    .finite()
    .positive()
    .max(2000)
    .nullable()
    .optional(),
  batteryCapacityUsableKWh: z
    .number()
    .finite()
    .positive()
    .max(2000)
    .nullable()
    .optional(),
  batteryCapacityGrossKWh: z
    .number()
    .finite()
    .positive()
    .max(2000)
    .nullable()
    .optional(),
  // An empty array means connector types are unknown, not unsupported.
  supportedConnectorTypes: z
    .array(vehicleConnectorTypeSchema)
    .max(VEHICLE_CONNECTOR_TYPES.length)
    .refine((types) => new Set(types).size === types.length, {
      message: "Connector types must be unique",
    })
    .nullable()
    .optional(),
  maxAcChargingPowerKw: z
    .number()
    .finite()
    .positive()
    .max(1000)
    .nullable()
    .optional(),
  maxDcChargingPowerKw: z
    .number()
    .finite()
    .positive()
    .max(1000)
    .nullable()
    .optional(),
});

function validateBatteryCapacityRelationship(
  data: {
    batteryCapacityUsableKWh?: number | null;
    batteryCapacityGrossKWh?: number | null;
  },
  context: z.RefinementCtx
) {
  const usable = data.batteryCapacityUsableKWh;
  const gross = data.batteryCapacityGrossKWh;

  if (usable != null && gross != null && usable > gross) {
    context.addIssue({
      code: "custom",
      path: ["batteryCapacityUsableKWh"],
      message: "Usable battery capacity cannot exceed gross capacity",
    });
  }
}

export const createVehicleProfileRequestSchema = vehicleDetailsSchema
  .extend({ confirmed: z.literal(true) })
  .strict()
  .superRefine(validateBatteryCapacityRelationship);

export const updateVehicleProfileRequestSchema = vehicleDetailsSchema
  .partial()
  .extend({ confirmed: z.literal(true) })
  .strict()
  .refine(
    (data) => Object.keys(data).some((key) => key !== "confirmed"),
    "At least one vehicle field is required"
  )
  .superRefine(validateBatteryCapacityRelationship);

export type CreateVehicleProfileRequest = z.infer<
  typeof createVehicleProfileRequestSchema
>;
export type UpdateVehicleProfileRequest = z.infer<
  typeof updateVehicleProfileRequestSchema
>;

export const selectVehicleRequestSchema=z.object({expectedSelectedVehicleId:z.string().regex(/^[a-f\d]{24}$/i).nullable()}).strict();
