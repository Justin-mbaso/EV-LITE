import mongoose, {
  Schema,
  Types,
  type Document,
  type Model,
} from "mongoose";

export const VEHICLE_CONNECTOR_TYPES = [
  "Type2",
  "CCS",
  "CCS1",
  "CCS2",
  "CHAdeMO",
  "Type1",
  "GB/T",
  "GB/T AC",
  "GB/T DC",
  "NACS",
] as const;

export type VehicleConnectorType = (typeof VEHICLE_CONNECTOR_TYPES)[number];

export interface VehicleDocument extends Document {
  userId: Types.ObjectId;
  make: string;
  vehicleModel: string;
  year: number;
  catalogueVariantId?: Types.ObjectId;
  trim?: string;
  vin?: string;
  /** Battery capacity reported without a usable/gross classification. */
  batteryCapacityKWh?: number;
  batteryCapacityUsableKWh?: number;
  batteryCapacityGrossKWh?: number;
  supportedConnectorTypes?: VehicleConnectorType[];
  maxAcChargingPowerKw?: number;
  maxDcChargingPowerKw?: number;
  confirmationStatus: "user-confirmed";
  confirmedAt: Date;
  creationIdempotencyKey?: string;
  creationPayloadHash?: string;
  creationStatus?: "in-progress" | "completed" | "unresolved";
  creationPurpose?: "primary" | "additional";
  createdAt: Date;
  updatedAt: Date;
}

const VehicleSchema = new Schema<VehicleDocument>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    make: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 100,
    },
    vehicleModel: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 100,
    },
    year: {
      type: Number,
      required: true,
      min: 1886,
      max: new Date().getFullYear() + 1,
      validate: {
        validator: Number.isInteger,
        message: "Year must be an integer",
      },
    },
    catalogueVariantId: {
      type: Schema.Types.ObjectId,
      ref: "VehicleSpecification",
    },
    trim: { type: String, trim: true, minlength: 1, maxlength: 100 },
    vin: {
      type: String,
      uppercase: true,
      trim: true,
      match: /^[A-HJ-NPR-Z0-9]{11,17}$/,
    },
    batteryCapacityKWh: {
      type: Number,
      min: Number.MIN_VALUE,
      max: 2000,
    },
    batteryCapacityUsableKWh: {
      type: Number,
      min: Number.MIN_VALUE,
      max: 2000,
    },
    batteryCapacityGrossKWh: {
      type: Number,
      min: Number.MIN_VALUE,
      max: 2000,
    },
    supportedConnectorTypes: {
      type: [String],
      enum: VEHICLE_CONNECTOR_TYPES,
      validate: {
        validator: (types: VehicleConnectorType[] | undefined) =>
          types == null ||
          (types.length <= VEHICLE_CONNECTOR_TYPES.length &&
            new Set(types).size === types.length),
        message: "Connector types must be unique and contain known values",
      },
      // An empty array means connector types are unknown, not unsupported.
      default: undefined,
    },
    maxAcChargingPowerKw: {
      type: Number,
      min: Number.MIN_VALUE,
      max: 1000,
    },
    maxDcChargingPowerKw: {
      type: Number,
      min: Number.MIN_VALUE,
      max: 1000,
    },
    confirmationStatus: {
      type: String,
      enum: ["user-confirmed"],
      required: true,
    },
    confirmedAt: { type: Date, required: true },
    creationIdempotencyKey: {
      type: String,
      minlength: 16,
      maxlength: 128,
      match: /^[A-Za-z0-9._~-]+$/,
    },
    creationPayloadHash: { type: String, match: /^[a-f0-9]{64}$/ },
    creationStatus: {
      type: String,
      enum: ["in-progress", "completed", "unresolved"],
    },
    creationPurpose: { type: String, enum: ["primary", "additional"] },
  },
  { timestamps: true, autoIndex: false }
);

VehicleSchema.pre("validate", function () {
  const usable = this.batteryCapacityUsableKWh;
  const gross = this.batteryCapacityGrossKWh;

  if (usable != null && gross != null && usable > gross) {
    this.invalidate(
      "batteryCapacityUsableKWh",
      "Usable battery capacity cannot exceed gross capacity"
    );
  }
});

VehicleSchema.index({ userId: 1, createdAt: -1 });
VehicleSchema.index(
  { userId: 1, creationIdempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: {
      creationIdempotencyKey: { $type: "string" },
    },
  }
);

export const Vehicle: Model<VehicleDocument> =
  mongoose.models.Vehicle ||
  mongoose.model<VehicleDocument>("Vehicle", VehicleSchema);
