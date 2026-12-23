import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface ChargingSessionDocument extends Document {
  userId: string;
  stationId: string;
  stationName: string;
  connectorId: string;
  startTime: Date;
  endTime?: Date;
  duration: number; // minutes
  energyDelivered?: number | null; // kWh; only verified when metricProvenance is charger-telemetry
  totalCost?: number | null; // Naira; only verified when metricProvenance is charger-telemetry
  averagePower?: number | null; // kW; only verified when metricProvenance is charger-telemetry
  batteryLevel?: number | null; // percentage (0-100), with batteryLevelSource
  batteryLevelStart?: number | null; // Optional user report, never a prerequisite for tracking
  vehicleId?: string;
  vehicle?: { make: string; model: string; year: number; trim?: string };
  connectorType?: string;
  stationProvenance?: "verified" | "unverified" | "demonstration" | "unknown";
  currency?: string;
  connectorEvidence?: "station-listed" | "user-reported";
  reportedEnergyKWh?: number | null;
  reportedCost?: number | null;
  reportedCurrency?: string | null;
  reportedAt?: Date;
  creationIdempotencyKey?: string;
  creationPayloadHash?: string;
  batteryLevelStartSource?: "unknown" | "user-reported";
  sessionMode?: "app-managed" | "charger-integrated";
  metricProvenance?: "unverified" | "charger-telemetry";
  batteryLevelSource?: "unknown" | "user-reported" | "charger-telemetry";
  status: "active" | "completed" | "cancelled";
  stationRating?: number; // 1-5, optional
  // Additional station details stored at session start
  stationAddress?: string;
  stationLocation?: {
    lat: number;
    lng: number;
  };
  stationPricePerKWh?: number; // Price at time of session (in Naira)
  stationPowerOutput?: number; // kW - station's power output capacity
  stationConnectorTypes?: string[]; // Available connector types at station
  stationAmenities?: string[]; // Amenities available at station
  stationOperatingHours?: string; // Operating hours
  stationIsCompanyStation?: boolean; // Legacy station-ownership flag
  stationRealtimeAvailability?: string; // Availability at session start
  createdAt: Date;
  updatedAt: Date;
}

const ChargingSessionSchema = new Schema<ChargingSessionDocument>(
  {
    userId: { type: String, required: true, index: true },
    stationId: { type: String, required: true },
    stationName: { type: String, required: true },
    connectorId: { type: String, required: true },
    startTime: { type: Date, required: true, default: Date.now },
    endTime: { type: Date },
    duration: { type: Number, default: 0 }, // minutes
    energyDelivered: { type: Number }, // kWh
    totalCost: { type: Number }, // Naira
    averagePower: { type: Number }, // kW
    batteryLevel: { type: Number, min: 0, max: 100 },
    batteryLevelStart: { type: Number, min: 0, max: 100 },
    vehicleId: { type: String },
    vehicle: { make: String, model: String, year: Number, trim: String },
    connectorType: String,
    stationProvenance: { type: String, enum: ["verified", "unverified", "demonstration", "unknown"] },
    currency: String,
    connectorEvidence: { type: String, enum: ["station-listed", "user-reported"] },
    reportedEnergyKWh: { type: Number, min: 0, max: 1000000 },
    reportedCost: { type: Number, min: 0, max: 1000000000000 },
    reportedCurrency: { type: String, match: /^[A-Z]{3}$/ },
    reportedAt: Date,
    creationIdempotencyKey: String,
    creationPayloadHash: String,
    batteryLevelStartSource: { type: String, enum: ["unknown", "user-reported"] },
    sessionMode: { type: String, enum: ["app-managed", "charger-integrated"] },
    metricProvenance: { type: String, enum: ["unverified", "charger-telemetry"] },
    batteryLevelSource: {
      type: String,
      enum: ["unknown", "user-reported", "charger-telemetry"],
    },
    status: {
      type: String,
      enum: ["active", "completed", "cancelled"],
      default: "active",
      index: true,
    },
    stationRating: { type: Number, min: 1, max: 5 },
    // Additional station details stored at session start
    stationAddress: { type: String },
    stationLocation: {
      lat: { type: Number },
      lng: { type: Number },
    },
    stationPricePerKWh: { type: Number }, // Price at time of session (in Naira)
    stationPowerOutput: { type: Number }, // kW - station's power output capacity
    stationConnectorTypes: { type: [String] }, // Available connector types
    stationAmenities: { type: [String] }, // Amenities available
    stationOperatingHours: { type: String }, // Operating hours
    stationIsCompanyStation: { type: Boolean }, // Legacy station-ownership flag
    stationRealtimeAvailability: { type: String }, // Availability at session start
  },
  { timestamps: true, autoIndex: false }
);

// Compound index for efficient queries
ChargingSessionSchema.index({ userId: 1, status: 1 });
ChargingSessionSchema.index({ userId: 1, startTime: -1 });
// Provision only after the explicit isolated-data review. Never sync/drop indexes on startup.
ChargingSessionSchema.index({ userId: 1, status: 1 }, { name: "one_active_session_per_user", unique: true, partialFilterExpression: { status: "active" } });
ChargingSessionSchema.index({ userId: 1, creationIdempotencyKey: 1 }, { name: "session_creation_key", unique: true, partialFilterExpression: { creationIdempotencyKey: { $type: "string" } } });

export const ChargingSession: Model<ChargingSessionDocument> =
  mongoose.models.ChargingSession ||
  mongoose.model<ChargingSessionDocument>(
    "ChargingSession",
    ChargingSessionSchema
  );
