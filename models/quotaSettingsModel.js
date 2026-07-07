import mongoose from "mongoose";

const quotaSettingsSchema = new mongoose.Schema(
  {
    key: { type: String, default: "global", unique: true },
    freePhotosLimit: { type: Number, default: 10 },
    freeStorageBytes: { type: Number, default: 50 * 1024 * 1024 },
    freeDailyUploadLimit: { type: Number, default: 10 },
    freeMonthlyUploadLimit: { type: Number, default: 100 },
    freeMaxFileSizeBytes: { type: Number, default: 50 * 1024 * 1024 },
  },
  { timestamps: true }
);

const QuotaSettings = mongoose.models.QuotaSettings || mongoose.model("QuotaSettings", quotaSettingsSchema);
export default QuotaSettings;
