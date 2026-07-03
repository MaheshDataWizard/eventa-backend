import express from "express";
import { apiAuth, adminAuth } from "../middleware/auth.js";
import {
  createSubscription,
  listSubscriptions,
  getSubscription,
  getMySubscription,
  updateSubscription,
  cancelSubscription,
  extendSubscription,
} from "../controllers/subscriptionController.js";

const router = express.Router();

// Admin routes
router.post("/", apiAuth, adminAuth, createSubscription);
router.get("/", apiAuth, adminAuth, listSubscriptions);
router.get("/:id", apiAuth, adminAuth, getSubscription);
router.put("/:id", apiAuth, adminAuth, updateSubscription);
router.post("/:id/cancel", apiAuth, adminAuth, cancelSubscription);
router.post("/:id/extend", apiAuth, adminAuth, extendSubscription);

// Photographer route to get their subscription
router.get("/me", apiAuth, getMySubscription);

export default router;
