import mongoose from "mongoose";

const planSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true },
    slug: { type: String, required: true, unique: true },
    description: { type: String },

    // Price in cents (smallest currency unit) - 0 for free
    priceCents: { type: Number, default: 0 },

    // Limits and features
    features: {
      storageBytes: { type: Number, default: 0 },
      dailyUploadLimit: { type: Number, default: 0 },
      monthlyUploadLimit: { type: Number, default: 0 },
      galleryLimit: { type: Number, default: 0 },
      privateGalleryLimit: { type: Number, default: 0 },
      maxFileSizeBytes: { type: Number, default: 0 },
      downloadEnabled: { type: Boolean, default: false },
      aiTagging: { type: Boolean, default: false },
      watermarkRemoval: { type: Boolean, default: false },
      prioritySupport: { type: Boolean, default: false },
      unlimited: { type: Boolean, default: false }
    },

    isActive: { type: Boolean, default: true },
    isDefault: { type: Boolean, default: false }
  },
  { timestamps: true }
);

planSchema.index({ slug: 1 });

const Plan = mongoose.models.Plan || mongoose.model("Plan", planSchema);
export default Plan;
