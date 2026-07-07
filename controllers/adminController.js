import User from "../models/userModel.js";
import StorageUsage from "../models/storageUsageModel.js";
import Subscription from "../models/subscriptionModel.js";
import Plan from "../models/planModel.js";
import Image from "../models/Image.js";
import Payment from "../models/paymentModel.js";
import QuotaSettings from "../models/quotaSettingsModel.js";

const startOfToday = (d = new Date()) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

export const dashboardStats = async (req, res) => {
  try {
    const totalPhotographers = await User.countDocuments({ role: "photographer" });
    const activeSubscribers = await Subscription.countDocuments({ status: "ACTIVE" });
    // Free users: photographers without active subscription or with free plan
    const freePlan = await Plan.findOne({ slug: "free" });
    let freeUsers = 0;
    if (freePlan) {
      const subsWithFree = await Subscription.find({ planId: freePlan._id }).distinct("photographerId");
      const photographers = await User.find({ role: "photographer" }).distinct("_id");
      freeUsers = photographers.filter((p) => !subsWithFree.includes(p)).length + subsWithFree.length;
    }

    const totalPhotos = await Image.countDocuments();
    const totalStorageAgg = await StorageUsage.aggregate([{ $group: { _id: null, total: { $sum: "$usedBytes" } } }]);
    const totalStorageUsed = (totalStorageAgg[0]?.total || 0);

    const revenueAgg = await Payment.aggregate([{ $match: { status: "COMPLETED" } }, { $group: { _id: null, total: { $sum: "$amount" } } }]);
    const revenue = revenueAgg[0]?.total || 0;

    const today = startOfToday();
    const todaysUploads = await Image.countDocuments({ createdAt: { $gte: today } });

    const expiringSubs = await Subscription.find({ endDate: { $exists: true, $gte: new Date(), $lte: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) } })
      .populate("photographerId", "name email")
      .populate("planId", "name");

    res.json({
      success: true,
      data: {
        totalPhotographers,
        activeSubscribers,
        freeUsers,
        totalPhotos,
        totalStorageUsed,
        revenue,
        todaysUploads,
        expiringSubs
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

export const listPhotographers = async (req, res) => {
  try {
    const page = parseInt(req.query.page || "1", 10);
    const limit = Math.min(parseInt(req.query.limit || "50", 10), 200);
    const skip = (page - 1) * limit;

    const photographers = await User.find({ role: "photographer" }).sort({ createdAt: -1 }).skip(skip).limit(limit).lean();

    // Attach usage, plan and photo counts
    const ids = photographers.map(p => p._id);
    const usages = await StorageUsage.find({}).lean();
    const subs = await Subscription.find({ status: "ACTIVE" }).populate('planId').lean();
    const images = await Image.find({}).lean();

    const photoMap = {};
    for (const image of images) {
      const key = image.photographerId?.toString();
      if (!key) continue;
      photoMap[key] = (photoMap[key] || 0) + 1;
    }
    const usageMap = {};
    for (const usage of usages) {
      usageMap[usage.photographerId?.toString()] = usage;
    }
    const subMap = {};
    for (const sub of subs) {
      subMap[sub.photographerId?.toString()] = sub;
    }

    const list = photographers.map(p => ({
      _id: p._id,
      name: p.name,
      email: p.email,
      createdAt: p.createdAt,
      isFrozen: Boolean(p.isFrozen),
      storageUsedBytes: usageMap[p._id?.toString()]?.usedBytes || 0,
      filesCount: usageMap[p._id?.toString()]?.filesCount || 0,
      todayUploads: usageMap[p._id?.toString()]?.todayUploads || 0,
      monthUploads: usageMap[p._id?.toString()]?.monthUploads || 0,
      plan: subMap[p._id?.toString()]?.planId?.name || null,
      photosUploaded: photoMap[p._id?.toString()] || 0
    }));

    const total = await User.countDocuments({ role: "photographer" });

    res.json({ success: true, data: { page, limit, total, list } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

export const getStorageForUser = async (req, res) => {
  try {
    const userId = req.params.id;
    const user = await User.findById(userId).lean();
    if (!user) return res.status(404).json({ success: false, message: "User not found" });

    const usage = await StorageUsage.findOne({ photographerId: userId }).lean();
    const sub = await Subscription.findOne({ photographerId: userId, status: "ACTIVE" }).populate('planId').lean();

    res.json({ success: true, data: { user: { _id: user._id, name: user.name, email: user.email }, usage, subscription: sub } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

export const getQuotaSettings = async (req, res) => {
  try {
    let settings = await QuotaSettings.findOne({ key: "global" }).lean();
    if (!settings) {
      settings = await QuotaSettings.create({ key: "global" });
    }

    res.json({ success: true, data: settings });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

export const updateQuotaSettings = async (req, res) => {
  try {
    const updates = req.body || {};
    const settings = await QuotaSettings.findOneAndUpdate(
      { key: "global" },
      { $set: updates },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );

    res.json({ success: true, data: settings });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

export const updatePhotographerStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { isFrozen } = req.body;

    const user = await User.findByIdAndUpdate(
      id,
      { $set: { isFrozen: Boolean(isFrozen) } },
      { new: true }
    );

    if (!user) {
      return res.status(404).json({ success: false, message: "Photographer not found" });
    }

    res.json({ success: true, data: { _id: user._id, isFrozen: user.isFrozen } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};
