import { canUploadBatch } from "../services/quotaService.js";

export const checkUploadQuota = async (req, res, next) => {
  try {
    const files = req.body.files;
    const photographerId = req.user.id || req.user._id;
    if (!files || !Array.isArray(files)) {
      return res.status(400).json({ success: false, message: "files array required" });
    }

    const result = await canUploadBatch(photographerId, files);
    if (!result.ok) {
      return res.status(403).json({ success: false, message: result.reason || "Quota exceeded" });
    }

    // Attach plan/subscription info to request for downstream use
    req.quota = result.details || {};
    next();
  } catch (err) {
    console.error("Quota middleware error:", err);
    return res.status(500).json({ success: false, message: "Quota check failed" });
  }
};

export default { checkUploadQuota };
