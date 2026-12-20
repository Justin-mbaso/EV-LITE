import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export type CatalogConnectorKind = "ac_only" | "dc_only" | "combo" | "unknown";

export interface CatalogConnector {
  standard: string;
  kind: CatalogConnectorKind;
  originalLabel: string;
}

export interface VehicleModelImage {
  perspective: "front" | "rear";
  url: string;
  sourceUrl: string;
  license: string;
  alt: string;
}

export interface VehicleSpecificationDocument extends Document {
  provider: string;
  providerRecordId: string;
  canonicalKey: string;
  providerVersion?: string;
  datasetUrl: string;
  identity: {
    make: string;
    model: string;
    year: number;
    trim?: string;
    variant?: string;
    drivetrain?: string;
    batteryConfiguration?: string;
    markets: string[];
    makeNormalized: string;
    modelNormalized: string;
  };
  specifications: Record<string, unknown>;
  connectors: CatalogConnector[];
  images: VehicleModelImage[];
  sources: Array<{
    type?: string;
    title: string;
    publisher?: string;
    url: string;
    accessedAt?: Date;
    license?: string;
  }>;
  dataQuality?: string;
  datasetLicense: string;
  retrievedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const sourceSchema = new Schema(
  {
    type: { type: String },
    title: { type: String, required: true },
    publisher: { type: String },
    url: { type: String, required: true },
    accessedAt: { type: Date },
    license: { type: String },
  },
  { _id: false }
);

const connectorSchema = new Schema(
  {
    standard: { type: String, required: true },
    kind: {
      type: String,
      enum: ["ac_only", "dc_only", "combo", "unknown"],
      required: true,
    },
    originalLabel: { type: String, required: true },
  },
  { _id: false }
);

const imageSchema = new Schema(
  {
    perspective: { type: String, enum: ["front", "rear"], required: true },
    url: { type: String, required: true },
    sourceUrl: { type: String, required: true },
    license: { type: String, required: true },
    alt: { type: String, required: true },
  },
  { _id: false }
);

const VehicleSpecificationSchema = new Schema<VehicleSpecificationDocument>(
  {
    provider: { type: String, required: true },
    providerRecordId: { type: String, required: true },
    canonicalKey: { type: String, required: true },
    providerVersion: { type: String },
    datasetUrl: { type: String, required: true },
    identity: {
      make: { type: String, required: true },
      model: { type: String, required: true },
      year: { type: Number, required: true },
      trim: { type: String },
      variant: { type: String },
      drivetrain: { type: String },
      batteryConfiguration: { type: String },
      markets: { type: [String], default: [] },
      makeNormalized: { type: String, required: true },
      modelNormalized: { type: String, required: true },
    },
    specifications: { type: Schema.Types.Mixed, default: {} },
    connectors: { type: [connectorSchema], default: [] },
    images: { type: [imageSchema], default: [] },
    sources: { type: [sourceSchema], default: [] },
    dataQuality: { type: String },
    datasetLicense: { type: String, required: true },
    retrievedAt: { type: Date, required: true },
  },
  { timestamps: true }
);

VehicleSpecificationSchema.index(
  { provider: 1, providerRecordId: 1 },
  { unique: true }
);
VehicleSpecificationSchema.index({
  "identity.makeNormalized": 1,
  "identity.modelNormalized": 1,
  "identity.year": 1,
});

export const VehicleSpecification: Model<VehicleSpecificationDocument> =
  mongoose.models.VehicleSpecification ||
  mongoose.model<VehicleSpecificationDocument>(
    "VehicleSpecification",
    VehicleSpecificationSchema
  );

export type VehicleSpecificationId = Types.ObjectId;
