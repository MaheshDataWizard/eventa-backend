import Plan from "../models/planModel.js";
import Subscription from "../models/subscriptionModel.js";
import StorageUsage from "../models/storageUsageModel.js";
import QuotaSettings from "../models/quotaSettingsModel.js";
import User from "../models/userModel.js";

const startOfToday = (d = new Date()) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const startOfMonth = (d = new Date()) => new Date(d.getFullYear(), d.getMonth(), 1);

export const getActivePlanForUser = async (photographerId) => {
  const sub = await Subscription.findOne({ photographerId, status: "ACTIVE" }).populate("planId");
  if (sub && sub.planId) return { plan: sub.planId, subscription: sub };
  const defaultPlan = await Plan.findOne({ isDefault: true });
  return { plan: defaultPlan, subscription: sub || null };
};

export const getEffectiveQuota = async (photographerId) => {
  const { plan, subscription } = await getActivePlanForUser(photographerId);
  const settings = await QuotaSettings.findOne({ key: "global" }).lean();

  if (plan && !plan.isDefault && plan.features) {
    return {
      plan,
      subscription,
      source: "subscription",
      features: plan.features,
      settings,
    };
  }

  const freeSettings = {
    photosLimit: settings?.freePhotosLimit ?? 10,
    storageBytes: settings?.freeStorageBytes ?? 50 * 1024 * 1024,
    dailyUploadLimit: settings?.freeDailyUploadLimit ?? 10,
    monthlyUploadLimit: settings?.freeMonthlyUploadLimit ?? 100,
    maxFileSizeBytes: settings?.freeMaxFileSizeBytes ?? 50 * 1024 * 1024,
    unlimited: false,
  };

  return {
    plan,
    subscription,
    source: "free-tier",
    features: freeSettings,
    settings,
  };
};

export const canUploadBatch = async (photographerId, files = []) => {
  // files: [{ name, size, type }]
  const { plan, subscription, features } = await getEffectiveQuota(photographerId);
  if (!plan && !features) return { ok: false, reason: "No plan found for user" };

  const user = await User.findById(photographerId).lean();
  if (user?.isFrozen) {
    return { ok: false, reason: "Account is frozen. Contact admin to restore access." };
  }

  const resolvedFeatures = features || {};
  const batchCount = files.length;
  const batchSize = files.reduce((s, f) => s + (f.size || 0), 0);

  // Storage allowance
  const extras = (subscription && subscription.addons && subscription.addons.extraStorageBytes) || 0;
  const allowedStorage = resolvedFeatures.unlimited ? 0 : (resolvedFeatures.storageBytes || 0) + extras;

  // File size limit
  const maxFileSize = resolvedFeatures.maxFileSizeBytes || 0;

  // Counters
  let usage = await StorageUsage.findOne({ photographerId });
  if (!usage) {
    usage = await StorageUsage.create({ photographerId });
  }

  // Reset daily/monthly counters when needed
  const now = new Date();
  const todayStart = startOfToday(now);
  const monthStart = startOfMonth(now);

  if (!usage.todayResetAt || new Date(usage.todayResetAt) < todayStart) {
    usage.todayUploads = 0;
    usage.todayResetAt = todayStart;
    await usage.save();
  }
  if (!usage.monthResetAt || new Date(usage.monthResetAt) < monthStart) {
    usage.monthUploads = 0;
    usage.monthResetAt = monthStart;
    await usage.save();
  }

  // Check individual file size
  if (maxFileSize > 0) {
    for (const f of files) {
      if ((f.size || 0) > maxFileSize) {
        return { ok: false, reason: `File ${f.name} exceeds max size of ${maxFileSize} bytes` };
      }
    }
  }

  if (resolvedFeatures.photosLimit && resolvedFeatures.photosLimit > 0) {
    if ((usage.filesCount || 0) + batchCount > resolvedFeatures.photosLimit) {
      return { ok: false, reason: `Photo limit exceeded. Maximum ${resolvedFeatures.photosLimit} photos allowed.` };
    }
  }

  // Check storage
  if (!resolvedFeatures.unlimited && allowedStorage > 0) {
    const projected = (usage.usedBytes || 0) + batchSize;
    if (projected > allowedStorage) {
      return { ok: false, reason: "Insufficient storage for this upload batch" };
    }
  }

  // Check daily limit
  if (resolvedFeatures.dailyUploadLimit && resolvedFeatures.dailyUploadLimit > 0) {
    if ((usage.todayUploads || 0) + batchCount > resolvedFeatures.dailyUploadLimit) {
      return { ok: false, reason: "Daily upload limit exceeded" };
    }
  }

  // Check monthly limit
  if (resolvedFeatures.monthlyUploadLimit && resolvedFeatures.monthlyUploadLimit > 0) {
    if ((usage.monthUploads || 0) + batchCount > resolvedFeatures.monthlyUploadLimit) {
      return { ok: false, reason: "Monthly upload limit exceeded" };
    }
  }

  return { ok: true, details: { plan, subscription, usage, features: resolvedFeatures, source: "free-tier" } };
};

export const applyUploadUsage = async (photographerId, addedBytes = 0, addedFiles = 0) => {
  const usage = await StorageUsage.findOneAndUpdate(
    { photographerId },
    {
      $inc: { usedBytes: addedBytes, filesCount: addedFiles, todayUploads: addedFiles, monthUploads: addedFiles }
    },
    { new: true, upsert: true }
  );
  return usage;
};

export default { getActivePlanForUser, getEffectiveQuota, canUploadBatch, applyUploadUsage };
