import Subscription from "../models/subscriptionModel.js";
import Plan from "../models/planModel.js";
import User from "../models/userModel.js";

export const createSubscription = async (req, res) => {
  try {
    const { photographerId, planId, startDate, endDate, recurring, providerSubscriptionId, addons } = req.body;
    const user = await User.findById(photographerId);
    if (!user) return res.status(404).json({ success: false, message: "Photographer not found" });

    const plan = await Plan.findById(planId);
    if (!plan) return res.status(404).json({ success: false, message: "Plan not found" });

    const subscription = await Subscription.create({ photographerId, planId, startDate, endDate, recurring, providerSubscriptionId, addons });
    res.status(201).json({ success: true, subscription });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

export const listSubscriptions = async (req, res) => {
  try {
    const subs = await Subscription.find()
      .populate("photographerId", "name email")
      .populate("planId", "name features")
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, subscriptions: subs });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

export const getSubscription = async (req, res) => {
  try {
    const sub = await Subscription.findById(req.params.id)
      .populate("photographerId", "name email")
      .populate("planId", "name features");
    if (!sub) return res.status(404).json({ success: false, message: "Subscription not found" });
    res.json({ success: true, subscription: sub });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

export const getMySubscription = async (req, res) => {
  try {
    const userId = req.user._id || req.user.id;
    const sub = await Subscription.findOne({ photographerId: userId })
      .populate("planId", "name features")
      .lean();
    res.json({ success: true, subscription: sub });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

export const updateSubscription = async (req, res) => {
  try {
    const updates = req.body;
    const sub = await Subscription.findByIdAndUpdate(req.params.id, updates, { new: true });
    if (!sub) return res.status(404).json({ success: false, message: "Subscription not found" });
    res.json({ success: true, subscription: sub });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

export const cancelSubscription = async (req, res) => {
  try {
    const sub = await Subscription.findByIdAndUpdate(req.params.id, { status: "CANCELLED", endDate: new Date() }, { new: true });
    if (!sub) return res.status(404).json({ success: false, message: "Subscription not found" });
    res.json({ success: true, message: "Subscription cancelled", subscription: sub });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

export const extendSubscription = async (req, res) => {
  try {
    const { extraDays } = req.body;
    const sub = await Subscription.findById(req.params.id);
    if (!sub) return res.status(404).json({ success: false, message: "Subscription not found" });
    const currentEnd = sub.endDate ? new Date(sub.endDate) : new Date();
    const newEnd = new Date(currentEnd.getTime() + (parseInt(extraDays, 10) || 0) * 24 * 60 * 60 * 1000);
    sub.endDate = newEnd;
    await sub.save();
    res.json({ success: true, subscription: sub });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};
