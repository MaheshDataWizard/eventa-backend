import mongoose from "mongoose";

const subscriptionSchema = new mongoose.Schema(
  {
    photographerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    planId: { type: mongoose.Schema.Types.ObjectId, ref: "Plan", required: true },
    status: {
      type: String,
      enum: ["ACTIVE", "PAST_DUE", "CANCELLED", "TRIAL", "EXPIRED"],
      default: "ACTIVE",
    },
    startDate: { type: Date, default: Date.now },
    endDate: { type: Date },
    recurring: { type: Boolean, default: true },
    // store payment provider subscription id if available
    providerSubscriptionId: { type: String },
    // optional custom storage or addons
    addons: {
      extraStorageBytes: { type: Number, default: 0 }
    }
  },
  { timestamps: true }
);

subscriptionSchema.index({ photographerId: 1, status: 1 });

const Subscription = mongoose.models.Subscription || mongoose.model("Subscription", subscriptionSchema);
export default Subscription;
