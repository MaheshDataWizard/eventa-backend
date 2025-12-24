import express from "express";
import { createPaymentOrder, getPaymentStatus, getEarnings } from "../controllers/paymentController.js";

const paymentRouter = express.Router();

// POST /api/payment/create-order → initiate payment
paymentRouter.post("/create-order", createPaymentOrder);

// GET /api/payment/status/:merchantTransactionId → check payment status
paymentRouter.get("/status/:merchantTransactionId", getPaymentStatus);

// GET /api/payment/earnings → get earnings for photographer
paymentRouter.get("/earnings", getEarnings);

export default paymentRouter;
