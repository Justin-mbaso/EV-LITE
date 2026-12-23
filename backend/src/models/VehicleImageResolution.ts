import mongoose, { Schema } from "mongoose";
import type { ImageIdentity } from "../services/vehicleImages/identity.js";

export interface LicensedVehicleImage {
  url: string; alt: string; sourceUrl: string; sourceFile: string; source: "commons" | "evlite" | "openverse-flickr" | "manufacturer";
  credit: string; license: string; licenseUrl: string; width: number; height: number;
  modelReference: boolean; match: "exact-year" | "model-generation" | "owner-reviewed-generation";
  verification: "source-metadata-validated" | "owner-reviewed-identity";
  evidence: string[]; checkedAt: string; contentHash: string;
  storage?: "filesystem" | "mongo" | "static" | "blob"; changes?: string; depictedTrim?: string | null;
}
export interface ImageResolutionRecord {
  _id: string; identity: ImageIdentity; status: "pending" | "ready" | "unresolved";
  image?: LicensedVehicleImage; reason?: string; leaseToken?: string; leaseExpiresAt?: Date;
  retryAfter?: Date; attempts: number; policyVersion?: number; updatedAt?: Date; createdAt?: Date;
}
const schema = new Schema<ImageResolutionRecord>({
  _id: { type: String, required: true }, identity: { type: Schema.Types.Mixed, required: true },
  status: { type: String, enum: ["pending", "ready", "unresolved"], required: true },
  image: { type: Schema.Types.Mixed }, reason: String, leaseToken: String, leaseExpiresAt: Date,
  retryAfter: Date, attempts: { type: Number, default: 0 }, policyVersion: Number,
}, { timestamps: true });
export const VehicleImageResolution = mongoose.models.VehicleImageResolution as mongoose.Model<ImageResolutionRecord> || mongoose.model<ImageResolutionRecord>("VehicleImageResolution", schema);
