import { z } from "zod";
import { chargingStationSchema } from "./chargingStations.js";

// Charging session status
export const chargingSessionStatusSchema = z.enum([
  "active",
  "completed",
  "cancelled",
]);

// Charging session schema
export const chargingSessionSchema = z.object({
  id: z.string(),
  userId: z.string(),
  stationId: z.string(),
  stationName: z.string(),
  connectorId: z.string(),
  connectorType: z.string().optional(),
  vehicleId: z.string().optional(),
  vehicle: z.object({ make: z.string(), model: z.string(), year: z.number(), trim: z.string().optional() }).optional(),
  stationProvenance: z.enum(["verified", "unverified", "demonstration", "unknown"]).optional(),
  currency: z.string().optional(),
  connectorEvidence: z.enum(["station-listed", "user-reported"]).optional(),
  reportedEnergyKWh: z.number().nonnegative().nullable().optional(),
  reportedCost: z.number().nonnegative().nullable().optional(),
  reportedCurrency: z.string().nullable().optional(),
  reportedAt: z.string().datetime().optional(),
  startTime: z.string().datetime(),
  endTime: z.string().datetime().optional(),
  duration: z.number().nullable(), // minutes; unavailable without a reliable recorded duration
  energyDelivered: z.number().nullable(), // kWh; only verified for charger telemetry
  totalCost: z.number().nullable(), // Naira; only verified for charger telemetry
  averagePower: z.number().nullable(), // kW; only verified for charger telemetry
  batteryLevel: z.number().min(0).max(100).nullable(), // value source is identified separately
  batteryLevelStart: z.number().min(0).max(100).nullable(),
  batteryLevelStartSource: z.enum(["unknown", "user-reported"]),
  sessionMode: z.enum(["app-managed", "charger-integrated"]),
  metricProvenance: z.enum(["unverified", "charger-telemetry"]),
  batteryLevelSource: z.enum([
    "unknown",
    "user-reported",
    "charger-telemetry",
  ]),
  status: chargingSessionStatusSchema,
  stationRating: z.number().min(1).max(5).optional(),
  // Additional station details stored at session start
  stationAddress: z.string().optional(),
  stationLocation: z
    .object({
      lat: z.number(),
      lng: z.number(),
    })
    .optional(),
  stationPricePerKWh: z.number().optional(), // Price at time of session
  stationPowerOutput: z.number().optional(), // kW - station's power output capacity
  stationConnectorTypes: z.array(z.string()).optional(), // Available connector types
  stationAmenities: z.array(z.string()).optional(), // Amenities available
  stationOperatingHours: z.string().optional(), // Operating hours
  stationIsCompanyStation: z.boolean().optional(), // Legacy station-ownership flag
  stationRealtimeAvailability: z.string().optional(), // Availability at session start
});

export type ChargingSession = z.infer<typeof chargingSessionSchema>;

// User stats schema
export const monthlyUsageSchema = z.object({
  month: z.string(), // "YYYY-MM"
  sessions: z.number(),
  energyUsed: z.number().nullable(), // kWh; unavailable if any included session is unverified
  totalSpent: z.number().nullable(), // Naira; unavailable if any included session is unverified
});

export const userStatsSchema = z.object({
  totalSessions: z.number(),
  totalEnergyUsed: z.number().nullable(), // kWh; unavailable if any included session is unverified
  totalSpent: z.number().nullable(), // Naira; unavailable if any included session is unverified
  averageSessionDuration: z.number().nullable(), // minutes
  favoriteStation: z.string().optional(),
  monthlyUsage: z.array(monthlyUsageSchema),
  totalDurationMinutes: z.number().nullable().optional(),
  currency: z.string().nullable().optional(),
  currencies: z.array(z.string()).optional(),
  period: z.enum(["all-time", "this-month"]).optional(),
  scope: z.enum(["real", "demo"]).optional(),
  completedSessions: z.number().optional(),
  measuredEnergySessions: z.number().optional(),
  measuredCostSessions: z.number().optional(),
  reportedValues: z.object({ energyKWh: z.number().nullable(), expenditure: z.number().nullable(), currency: z.string().nullable(), energySessions: z.number(), costSessions: z.number() }).optional(),
});

export type UserStats = z.infer<typeof userStatsSchema>;
export type MonthlyUsage = z.infer<typeof monthlyUsageSchema>;

// Request schemas
export const startChargingSessionRequestSchema = z.object({
  stationId: z.string().min(1).max(200),
  connectorId: z.string().min(1).max(250),
  connectorType: z.string().optional(), // Connector type (e.g., "CCS", "CHAdeMO") - used for validation
  batteryLevelStart: z.number().min(0).max(100).optional(),
  vehicleId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  compatibilityAcknowledged: z.boolean().optional(),
  // Station object with full details - required to ensure proper data capture
  station: chargingStationSchema.optional(), // Legacy payload accepted, never authoritative
}).strict();

export const sessionIdempotencyKeySchema = z.string().min(16).max(128).regex(/^[A-Za-z0-9._~-]+$/);

export type StartChargingSessionRequest = z.infer<
  typeof startChargingSessionRequestSchema
>;

export const endChargingSessionRequestSchema = z.object({
  sessionId: z.string(),
  batteryLevelEnd: z.number().min(0).max(100).optional(),
  stationRating: z.number().min(1).max(5).optional(),
});

export type EndChargingSessionRequest = z.infer<
  typeof endChargingSessionRequestSchema
>;

export const getSessionsRequestSchema = z.object({
  filter: z.enum(["recent", "this-month", "all-time"]).optional(),
  // Coerce query string values to numbers
  limit: z.coerce.number().int().positive().max(100).optional(),
  offset: z.coerce.number().int().nonnegative().optional(),
  scope: z.enum(["real", "demo"]).optional(),
});

export const sessionStatsRequestSchema = z.object({
  filter: z.enum(["all-time", "this-month"]).optional().default("all-time"),
  scope: z.enum(["real", "demo"]).optional().default("real"),
});

export type GetSessionsRequest = z.infer<typeof getSessionsRequestSchema>;

// Update active session schema (user-reported battery value and optional compatibility field)
export const updateActiveSessionRequestSchema = z.object({
  batteryLevel: z.number().min(0).max(100),
  // Retained for request compatibility; client-supplied energy is not trusted or persisted.
  energyDelivered: z.number().nonnegative().optional(),
});

export type UpdateActiveSessionRequest = z.infer<
  typeof updateActiveSessionRequestSchema
>;

export const reportedSessionValuesSchema = z.object({
  reportedEnergyKWh: z.number().finite().min(0).max(1000000).nullable().optional(),
  reportedCost: z.number().finite().min(0).max(1000000000000).nullable().optional(),
  reportedCurrency: z.string().regex(/^[A-Z]{3}$/).optional(),
}).strict().refine(value => value.reportedEnergyKWh !== undefined || value.reportedCost !== undefined, "Enter a reading or expenditure")
  .refine(value => value.reportedCost == null || Boolean(value.reportedCurrency), "Choose a currency for the reported expenditure")
  .refine(value => !value.reportedCurrency || value.reportedCost != null, "A currency requires reported expenditure");
export type ReportedSessionValues = z.infer<typeof reportedSessionValuesSchema>;
