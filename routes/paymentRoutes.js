import express from "express";
import { createPaymentOrder, createSubscriptionOrder, getEarnings, getPaymentStatus } from "../controllers/paymentController.js";
import { phonepeWebhook } from "../controllers/paymentWebhookController.js";
import { apiAuth, photographerAuth } from "../middleware/auth.js";
import { getPaymentConfig, savePaymentConfig } from "../controllers/paymentConfigController.js";
import { sendPaymentConfigOtp, verifyPaymentConfigOtpAndSave } from "../controllers/otpController.js";

const paymentRouter = express.Router();

paymentRouter.post("/create-order", createPaymentOrder);
paymentRouter.post("/create-subscription", apiAuth, photographerAuth, createSubscriptionOrder);
paymentRouter.get("/status/:merchantTransactionId", getPaymentStatus);
paymentRouter.post("/phonepe/webhook", phonepeWebhook);
paymentRouter.get("/earnings", apiAuth, photographerAuth, getEarnings);
paymentRouter.post('/payment-config', apiAuth, photographerAuth, savePaymentConfig);
paymentRouter.get('/payment-config', apiAuth, photographerAuth, getPaymentConfig);
paymentRouter.post(
  '/payment-config/otp/send',
  apiAuth,
  photographerAuth,
  sendPaymentConfigOtp
);
paymentRouter.post(
  '/payment-config/otp/verify',
  apiAuth,
  photographerAuth,
  verifyPaymentConfigOtpAndSave
);

export default paymentRouter;