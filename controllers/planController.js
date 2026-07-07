import Plan from "../models/planModel.js";

export const createPlan = async (req, res) => {
  try {
    if (req.user.role !== "admin") return res.status(403).json({ success: false, message: "Admin only" });

    const {
      name,
      slug,
      description,
      duration,
      priceCents,
      features,
      offer,
      isActive,
    } = req.body;

    const exists = await Plan.findOne({ slug });
    if (exists) return res.status(400).json({ success: false, message: "Plan slug already exists" });

    const plan = await Plan.create({ name, slug, description, duration, priceCents, features, offer, isActive });
    res.status(201).json({ success: true, plan });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

export const listPlans = async (req, res) => {
  try {
    const plans = await Plan.find().sort({ priceCents: 1 }).lean();
    res.json({ success: true, plans });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

export const listPublicPlans = async (req, res) => {
  try {
    const plans = await Plan.find({ isActive: true }).sort({ priceCents: 1 }).lean();
    res.json({ success: true, plans });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

export const getPlan = async (req, res) => {
  try {
    const plan = await Plan.findById(req.params.id);
    if (!plan) return res.status(404).json({ success: false, message: "Plan not found" });
    res.json({ success: true, plan });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

export const updatePlan = async (req, res) => {
  try {
    if (req.user.role !== "admin") return res.status(403).json({ success: false, message: "Admin only" });
    const updates = req.body;
    const plan = await Plan.findByIdAndUpdate(req.params.id, updates, { new: true });
    if (!plan) return res.status(404).json({ success: false, message: "Plan not found" });
    res.json({ success: true, plan });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

export const deletePlan = async (req, res) => {
  try {
    if (req.user.role !== "admin") return res.status(403).json({ success: false, message: "Admin only" });
    // Soft delete: mark inactive
    const plan = await Plan.findByIdAndUpdate(req.params.id, { isActive: false }, { new: true });
    if (!plan) return res.status(404).json({ success: false, message: "Plan not found" });
    res.json({ success: true, message: "Plan disabled", plan });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};
