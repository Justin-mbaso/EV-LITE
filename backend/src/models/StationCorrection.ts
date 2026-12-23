import mongoose, { Schema, type Model, type InferSchemaType } from "mongoose";

const schema = new Schema({
  userId: { type: String, required: true },
  stationId: { type: String, required: true },
  message: { type: String, required: true, maxlength: 1200 },
  sourceUrl: { type: String, maxlength: 1000 },
  status: { type: String, enum: ["pending"], default: "pending" },
}, { timestamps: true, autoIndex: false });

// Suggestions are queued for review; they never update the authoritative registry.
export const StationCorrection: Model<InferSchemaType<typeof schema>> = mongoose.models.StationCorrection || mongoose.model("StationCorrection", schema);
