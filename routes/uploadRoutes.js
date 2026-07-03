import express from "express";
import {
  generateUploadUrls,
  confirmUploads,
  getUploadStatus
} from "../controllers/uploadController.js";
import { apiAuth, photographerAuth } from "../middleware/auth.js";
import { checkUploadQuota } from "../middleware/quota.js";

const router = express.Router();

// Generate signed URLs for direct R2 upload
router.post("/generate-urls",
  apiAuth,
  photographerAuth,
  checkUploadQuota,
  generateUploadUrls
);

// Confirm successful uploads and update metadata
router.post("/confirm",
  apiAuth,
  photographerAuth,
  confirmUploads
);

// Get upload status for an event
router.get("/status/:eventId",
  apiAuth,
  photographerAuth,
  getUploadStatus
);

// Legacy endpoint - kept for backward compatibility but deprecated
router.post("/:id",
  apiAuth,
  photographerAuth,
  (req, res) => {
    res.status(410).json({
      success: false,
      message: "This endpoint is deprecated. Please use /generate-urls for new uploads."
    });
  }
);

export default router;
