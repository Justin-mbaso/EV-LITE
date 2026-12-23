import mongoose, { Schema } from "mongoose";

export interface VehicleImageAssetRecord {
  _id: string; bytes: Buffer; byteLength: number; contentType: string;
  width: number; height: number; createdAt?: Date;
}
const schema = new Schema<VehicleImageAssetRecord>({
  _id: { type: String, required: true },
  bytes: { type: Buffer, required: true, select: false },
  byteLength: { type: Number, required: true, min: 1, max: 3 * 1024 * 1024 },
  contentType: { type: String, enum: ["image/webp"], required: true },
  width: { type: Number, required: true }, height: { type: Number, required: true },
}, { timestamps: { createdAt: true, updatedAt: false }, autoCreate: false, autoIndex: false });
export const VehicleImageAsset = mongoose.models.VehicleImageAsset as mongoose.Model<VehicleImageAssetRecord> || mongoose.model<VehicleImageAssetRecord>("VehicleImageAsset", schema);

interface BudgetRecord { _id: string; reservedBytes: number; }
const budgetSchema = new Schema<BudgetRecord>({ _id: { type: String, required: true }, reservedBytes: { type: Number, default: 0, min: 0 } }, { autoCreate: false, autoIndex: false });
export const VehicleImageStorageBudget = mongoose.models.VehicleImageStorageBudget as mongoose.Model<BudgetRecord> || mongoose.model<BudgetRecord>("VehicleImageStorageBudget", budgetSchema);
