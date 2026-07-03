import express from "express";
import { apiAuth, adminAuth } from "../middleware/auth.js";
import { createPlan, listPlans, getPlan, updatePlan, deletePlan } from "../controllers/planController.js";

const router = express.Router();

// Admin only routes
router.post("/", apiAuth, adminAuth, createPlan);
router.get("/", apiAuth, adminAuth, listPlans);
router.get("/:id", apiAuth, adminAuth, getPlan);
router.put("/:id", apiAuth, adminAuth, updatePlan);
router.delete("/:id", apiAuth, adminAuth, deletePlan);

export default router;
