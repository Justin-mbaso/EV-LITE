import mongoose, { Schema } from "mongoose";
export interface ImageProviderState { _id: string; leaseToken?: string; leaseUntil?: Date; blockedUntil?: Date; lastHttpStatus?: number; lastErrorCode?: string; lastRequestStage?: string; lastSuccessAt?: Date; usageDay?: string; requestsToday?: number }
const schema = new Schema<ImageProviderState>({ _id: String, leaseToken: String, leaseUntil: Date, blockedUntil: Date, lastHttpStatus: Number, lastErrorCode: String, lastRequestStage: String, lastSuccessAt: Date, usageDay:String,requestsToday:Number });
export const VehicleImageProviderState = mongoose.models.VehicleImageProviderState as mongoose.Model<ImageProviderState> || mongoose.model<ImageProviderState>("VehicleImageProviderState", schema);
