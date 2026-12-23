import mongoose, { Schema } from "mongoose";

export interface VehicleImageBlobAssetRecord {
  _id: string; storeId: string; contentHash: string; url: string;
  byteLength: number; width: number; height: number;
}
// Metadata only: licensed photograph bytes remain in Blob, not Atlas.
const schema = new Schema<VehicleImageBlobAssetRecord>({
  _id: { type: String, required: true }, storeId: { type: String, required: true },
  contentHash: { type: String, required: true }, url: { type: String, required: true },
  byteLength: { type: Number, required: true, min: 1, max: 3 * 1024 * 1024 },
  width: { type: Number, required: true }, height: { type: Number, required: true },
}, { timestamps: true, autoCreate: false, autoIndex: false });
export const VehicleImageBlobAsset = mongoose.models.VehicleImageBlobAsset as mongoose.Model<VehicleImageBlobAssetRecord> || mongoose.model<VehicleImageBlobAssetRecord>("VehicleImageBlobAsset", schema);
