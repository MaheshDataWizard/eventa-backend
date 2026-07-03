import mongoose from "mongoose";

const storageUsageSchema = new mongoose.Schema(
  {
    photographerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    usedBytes: { type: Number, default: 0 },
    filesCount: { type: Number, default: 0 },
    // maintain rolling daily/monthly counters for quotas
    todayUploads: { type: Number, default: 0 },
    monthUploads: { type: Number, default: 0 },
    // last reset timestamps
    todayResetAt: { type: Date, default: () => new Date() },
    monthResetAt: { type: Date, default: () => new Date() }
  },
  { timestamps: true }
);

storageUsageSchema.index({ photographerId: 1 });

const StorageUsage = mongoose.models.StorageUsage || mongoose.model("StorageUsage", storageUsageSchema);
export default StorageUsage;
