import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface AdvisorDailyUsageDocument extends Document {
  userId: string;
  dateKey: string;
  used: number;
  requestIds: string[];
  createdAt: Date;
  updatedAt: Date;
}

const AdvisorDailyUsageSchema = new Schema<AdvisorDailyUsageDocument>(
  {
    userId: { type: String, required: true },
    dateKey: { type: String, required: true },
    used: { type: Number, required: true, min: 0, default: 0 },
    requestIds: { type: [String], default: [] },
  },
  { timestamps: true }
);

AdvisorDailyUsageSchema.index({ userId: 1, dateKey: 1 }, { unique: true });

export const AdvisorDailyUsage: Model<AdvisorDailyUsageDocument> =
  mongoose.models.AdvisorDailyUsage ||
  mongoose.model<AdvisorDailyUsageDocument>(
    "AdvisorDailyUsage",
    AdvisorDailyUsageSchema
  );
