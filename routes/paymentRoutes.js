import express from "express";
import { createPaymentOrder, getPaymentStatus } from "../controllers/paymentController.js";
import { phonepeWebhook } from "../controllers/paymentWebhookController.js";

const router = express.Router();

router.post("/create-order", createPaymentOrder);
router.get("/status/:merchantTransactionId", getPaymentStatus);
router.post("/phonepe/webhook", phonepeWebhook);

export default router;
