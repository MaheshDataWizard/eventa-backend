import express from "express";
import { apiAuth, adminAuth } from "../middleware/auth.js";
import { dashboardStats, listPhotographers, getStorageForUser } from "../controllers/adminController.js";

const router = express.Router();

router.get("/dashboard", apiAuth, adminAuth, dashboardStats);
router.get("/photographers", apiAuth, adminAuth, listPhotographers);
router.get("/storage/:id", apiAuth, adminAuth, getStorageForUser);

export default router;
