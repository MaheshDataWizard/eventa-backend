import User from "../models/userModel.js";
import StorageUsage from "../models/storageUsageModel.js";
import Subscription from "../models/subscriptionModel.js";
import Plan from "../models/planModel.js";
import Image from "../models/Image.js";
import Payment from "../models/paymentModel.js";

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
    const usages = await StorageUsage.find({ photographerId: { $in: ids } }).lean();
    const subs = await Subscription.find({ photographerId: { $in: ids }, status: "ACTIVE" }).populate('planId').lean();
    const photoCounts = await Image.aggregate([
      { $match: { photographerId: { $in: ids } } },
      { $group: { _id: "$photographerId", count: { $sum: 1 } } }
    ]);

    const photoMap = {};
    for (const p of photoCounts) photoMap[p._id.toString()] = p.count;
    const usageMap = {};
    for (const u of usages) usageMap[u.photographerId.toString()] = u;
    const subMap = {};
    for (const s of subs) subMap[s.photographerId.toString()] = s;

    const list = photographers.map(p => ({
      _id: p._id,
      name: p.name,
      email: p.email,
      createdAt: p.createdAt,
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
