import Role from "../models/roleModel.js";
import User from "../models/userModel.js";

export const createRole = async (req, res) => {
  try {
    const { name, description, permissions } = req.body;
    const exists = await Role.findOne({ name });
    if (exists) return res.status(400).json({ success: false, message: "Role exists" });
    const role = await Role.create({ name, description, permissions: permissions || [] });
    res.status(201).json({ success: true, role });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

export const listRoles = async (req, res) => {
  try {
    const roles = await Role.find().lean();
    res.json({ success: true, roles });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

export const assignRole = async (req, res) => {
  try {
    const { userId, role } = req.body;
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ success: false, message: "User not found" });
    const roleDoc = await Role.findOne({ name: role });
    if (!roleDoc) return res.status(404).json({ success: false, message: "Role not found" });
    user.role = role;
    await user.save();
    res.json({ success: true, user });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};
