import express from "express";
import { createPaymentOrder, getEarnings, getPaymentStatus } from "../controllers/paymentController.js";
import { phonepeWebhook } from "../controllers/paymentWebhookController.js";
import { apiAuth, photographerAuth } from "../middleware/auth.js";
import { getPaymentConfig, savePaymentConfig } from "../controllers/paymentConfigController.js";

const paymentRouter = express.Router();

paymentRouter.post("/create-order", createPaymentOrder);
paymentRouter.get("/status/:merchantTransactionId", getPaymentStatus);
paymentRouter.post("/phonepe/webhook", phonepeWebhook);
paymentRouter.get("/earnings", apiAuth, photographerAuth, getEarnings);
paymentRouter.post('/payment-config', apiAuth, photographerAuth, savePaymentConfig);
paymentRouter.get('/payment-config', apiAuth, photographerAuth, getPaymentConfig);

export default paymentRouter;