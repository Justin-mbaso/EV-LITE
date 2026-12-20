import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface AdvisorMessageDocument extends Document {
  conversationId: mongoose.Types.ObjectId;
  userId: string;
  role: "user" | "assistant";
  roleOrder: number;
  sequence: number;
  content: string;
  requestId?: string;
  requestFingerprint?: string;
  status?: "processing" | "failed" | "completed";
  usageDate?: string;
  leaseExpiresAt?: Date;
  failureCode?: string;
  contextIdentifiers?: { vehicleId?: string };
  providerModel?: string;
  usage?: {
    promptTokens?: number;
    completionTokens?: number;
    totalTokens?: number;
  };
  createdAt: Date;
  updatedAt: Date;
}

const AdvisorMessageSchema = new Schema<AdvisorMessageDocument>(
  {
    conversationId: {
      type: Schema.Types.ObjectId,
      ref: "AdvisorConversation",
      required: true,
    },
    userId: { type: String, required: true },
    role: { type: String, enum: ["user", "assistant"], required: true },
    roleOrder: { type: Number, required: true },
    sequence: { type: Number, required: true, min: 1 },
    content: { type: String, required: true, maxlength: 8000 },
    requestId: { type: String },
    requestFingerprint: { type: String, select: false },
    status: { type: String, enum: ["processing", "failed", "completed"] },
    usageDate: { type: String },
    leaseExpiresAt: { type: Date },
    failureCode: { type: String },
    contextIdentifiers: {
      vehicleId: { type: String },
    },
    providerModel: { type: String },
    usage: {
      promptTokens: { type: Number, min: 0 },
      completionTokens: { type: Number, min: 0 },
      totalTokens: { type: Number, min: 0 },
    },
  },
  { timestamps: true }
);

AdvisorMessageSchema.index({ conversationId: 1, sequence: 1, roleOrder: 1 }, { unique: true });
AdvisorMessageSchema.index({ userId: 1, conversationId: 1, sequence: 1 });
AdvisorMessageSchema.index(
  { userId: 1, requestId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      role: "user",
      requestId: { $type: "string" },
    },
  }
);
AdvisorMessageSchema.index({ conversationId: 1, createdAt: -1 });

export const AdvisorMessage: Model<AdvisorMessageDocument> =
  mongoose.models.AdvisorMessage ||
  mongoose.model<AdvisorMessageDocument>("AdvisorMessage", AdvisorMessageSchema);
