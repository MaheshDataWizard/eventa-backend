import Role from "../models/roleModel.js";
import User from "../models/userModel.js";

export const requirePermission = (permission) => {
  return async (req, res, next) => {
    try {
      const userId = req.user._id || req.user.id;
      const user = await User.findById(userId).lean();
      if (!user) return res.status(401).json({ success: false, message: "User not found" });

      // Superadmin bypass
      if (user.role === "superadmin") return next();

      const roleDoc = await Role.findOne({ name: user.role }).lean();
      if (!roleDoc) return res.status(403).json({ success: false, message: "Role not configured" });

      if (Array.isArray(roleDoc.permissions) && roleDoc.permissions.includes(permission)) {
        return next();
      }

      return res.status(403).json({ success: false, message: "Permission denied" });
    } catch (err) {
      console.error("Permission middleware error:", err);
      return res.status(500).json({ success: false, message: "Permission check failed" });
    }
  };
};

export default { requirePermission };
