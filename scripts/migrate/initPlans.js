import dotenv from "dotenv";
import connectDB from "../../config/db.js";
import Plan from "../../models/planModel.js";

dotenv.config();

const GB = 1024 * 1024 * 1024;

const defaultPlans = [
  {
    name: "Free",
    slug: "free",
    description: "Free plan with basic limits",
    priceCents: 0,
    isDefault: true,
    features: {
      storageBytes: 2 * GB,
      dailyUploadLimit: 20,
      monthlyUploadLimit: 300,
      galleryLimit: 9999,
      privateGalleryLimit: 5,
      maxFileSizeBytes: 20 * 1024 * 1024,
      downloadEnabled: false,
      aiTagging: false,
      watermarkRemoval: false,
      prioritySupport: false,
      unlimited: false
    }
  },
  {
    name: "Basic",
    slug: "basic",
    description: "20 GB storage plan",
    priceCents: 1000,
    features: {
      storageBytes: 20 * GB,
      dailyUploadLimit: 200,
      monthlyUploadLimit: 3000,
      galleryLimit: 9999,
      privateGalleryLimit: 20,
      maxFileSizeBytes: 50 * 1024 * 1024,
      downloadEnabled: true,
      aiTagging: false,
      watermarkRemoval: false,
      prioritySupport: false,
      unlimited: false
    }
  },
  {
    name: "Professional",
    slug: "professional",
    description: "100 GB storage, priority features",
    priceCents: 2500,
    features: {
      storageBytes: 100 * GB,
      dailyUploadLimit: 0, // 0 means unlimited
      monthlyUploadLimit: 0,
      galleryLimit: 9999,
      privateGalleryLimit: 50,
      maxFileSizeBytes: 200 * 1024 * 1024,
      downloadEnabled: true,
      aiTagging: true,
      watermarkRemoval: true,
      prioritySupport: true,
      unlimited: false
    }
  },
  {
    name: "Enterprise",
    slug: "enterprise",
    description: "Unlimited everything for enterprise customers",
    priceCents: 0,
    features: {
      storageBytes: 0, // 0 interpreted as unlimited
      dailyUploadLimit: 0,
      monthlyUploadLimit: 0,
      galleryLimit: 0,
      privateGalleryLimit: 0,
      maxFileSizeBytes: 0,
      downloadEnabled: true,
      aiTagging: true,
      watermarkRemoval: true,
      prioritySupport: true,
      unlimited: true
    },
    isActive: false
  }
];

const run = async () => {
  await connectDB();
  for (const p of defaultPlans) {
    const exists = await Plan.findOne({ slug: p.slug }).lean();
    if (exists) {
      console.log(`Plan ${p.slug} already exists, skipping`);
      continue;
    }
    await Plan.create(p);
    console.log(`Created plan ${p.slug}`);
  }
  process.exit(0);
};

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
