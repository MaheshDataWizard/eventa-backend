import express from "express";
import { apiAuth, adminAuth } from "../middleware/auth.js";
import { dashboardStats, listPhotographers, getStorageForUser, getQuotaSettings, updateQuotaSettings } from "../controllers/adminController.js";

const router = express.Router();

router.get("/dashboard", apiAuth, adminAuth, dashboardStats);
router.get("/photographers", apiAuth, adminAuth, listPhotographers);
router.get("/storage/:id", apiAuth, adminAuth, getStorageForUser);
router.get("/quota-settings", apiAuth, adminAuth, getQuotaSettings);
router.put("/quota-settings", apiAuth, adminAuth, updateQuotaSettings);

export default router;
