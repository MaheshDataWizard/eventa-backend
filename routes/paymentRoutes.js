import express from "express";
import { createPaymentOrder, verifyPayment } from "../controllers/paymentController.js";

const paymentRouter = express.Router();

// POST /api/payment/create-order → initiate payment
paymentRouter.post("/create-order", createPaymentOrder);

// POST /api/payment/verify-payment → verify payment after completion
paymentRouter.post("/verify-payment", verifyPayment);

export default paymentRouter;
