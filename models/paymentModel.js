import mongoose from "mongoose";

const paymentSchema = new mongoose.Schema(
  {
    merchantTransactionId: { type: String, required: true, unique: true },

    eventId: { type: mongoose.Schema.Types.ObjectId, ref: "Event" },
    planId: { type: mongoose.Schema.Types.ObjectId, ref: "Plan" },
    photographerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },

    amount: { type: Number, required: true },

    photoKeys: [{ type: String }],
    imagesCount: { type: Number, default: 0 },

    paymentMethod: { type: String, enum: ["phonepe", "gpay"], required: true },
    purpose: { type: String, enum: ["event", "subscription"], default: "event" },

    // Payment info
    status: {
      type: String,
      enum: ["PENDING", "COMPLETED", "FAILED"],
      default: "PENDING",
      index: true,
    },

    transactionId: String,
    utr: String,
    payerName: String,

    completedAt: Date,
  },
  { timestamps: true }
);

paymentSchema.index({ photographerId: 1, createdAt: -1 });
paymentSchema.index({ eventId: 1, status: 1 });

export default mongoose.model("Payment", paymentSchema);