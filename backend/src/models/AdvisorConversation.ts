import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface AdvisorConversationDocument extends Document {
  userId: string;
  title: string;
  status: "active" | "deleting";
  nextSequence: number;
  lastMessageAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const AdvisorConversationSchema = new Schema<AdvisorConversationDocument>(
  {
    userId: { type: String, required: true },
    title: { type: String, required: true, default: "EV-LITE Advisor" },
    status: {
      type: String,
      enum: ["active", "deleting"],
      required: true,
      default: "active",
    },
    nextSequence: { type: Number, required: true, default: 0 },
    lastMessageAt: { type: Date },
  },
  { timestamps: true }
);

AdvisorConversationSchema.index({ userId: 1, status: 1, updatedAt: -1 });

export const AdvisorConversation: Model<AdvisorConversationDocument> =
  mongoose.models.AdvisorConversation ||
  mongoose.model<AdvisorConversationDocument>(
    "AdvisorConversation",
    AdvisorConversationSchema
  );
