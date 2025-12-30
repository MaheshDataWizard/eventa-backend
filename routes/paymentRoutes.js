import express from "express";
import { createPaymentOrder, getEarnings, getPaymentStatus } from "../controllers/paymentController.js";
import { phonepeWebhook } from "../controllers/paymentWebhookController.js";
import { apiAuth, photographerAuth } from "../middleware/auth.js";

const router = express.Router();

router.post("/create-order", createPaymentOrder);
router.get("/status/:merchantTransactionId", getPaymentStatus);
router.post("/phonepe/webhook", phonepeWebhook);
router.get("/earnings", apiAuth, photographerAuth, getEarnings);

export default router;
