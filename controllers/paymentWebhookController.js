import crypto from "crypto";
import Payment from "../models/paymentModel.js";
import Subscription from "../models/subscriptionModel.js";
import Plan from "../models/planModel.js";
import { notifyUser } from "../services/notificationService.js";

export const phonepeWebhook = async (req, res) => {
  try {
    const receivedChecksum = req.headers["x-verify"];
    const base64Payload = req.body.response;

    if (!base64Payload || !receivedChecksum) {
      return res.sendStatus(400);
    }

    const calculatedChecksum =
      crypto
        .createHash("sha256")
        .update(base64Payload + process.env.PHONEPE_SALT_KEY)
        .digest("hex") +
      "###" +
      process.env.PHONEPE_SALT_INDEX;

    if (receivedChecksum !== calculatedChecksum) {
      return res.sendStatus(401);
    }

    const decodedPayload = Buffer.from(base64Payload, "base64").toString();
    const payload = JSON.parse(decodedPayload);

    const { merchantTransactionId, amount, state } = payload.data || {};

    if (!merchantTransactionId || !amount || !state) {
      return res.sendStatus(200);
    }

    const payment = await Payment.findOne({ merchantTransactionId });
    if (!payment) {
      return res.sendStatus(200);
    }

    // Idempotency: do not update again
    if (payment.status === "COMPLETED" || payment.status === "FAILED") {
      return res.sendStatus(200);
    }

    // Amount verification (paise)
    if (payment.amount * 100 !== amount) {
      payment.status = "FAILED";
      await payment.save();
      return res.sendStatus(200);
    }

    if (state === "COMPLETED") {
      payment.status = "COMPLETED";
      payment.completedAt = new Date();
      payment.payerName =
        payload.data.paymentInstrument?.accountHolderName || null;
      payment.transactionId = payload.data.transactionId;
      payment.responseCode = payload.data.responseCode;
      payment.instrumentType = payload.data.paymentInstrument?.type;
      payment.utr = payload.data.paymentInstrument?.utr;
      payment.imagesCount = payment.photoKeys.length;

      if (payment.purpose === "subscription" && payment.planId) {
        try {
          const plan = await Plan.findById(payment.planId);
          const base = payment.completedAt && payment.completedAt > new Date() ? new Date(payment.completedAt) : new Date();
          const newEnd = new Date(base.getTime() + 30 * 24 * 60 * 60 * 1000);

          const sub = await Subscription.findOne({ photographerId: payment.photographerId });
          if (sub) {
            sub.status = "ACTIVE";
            sub.planId = payment.planId;
            sub.startDate = sub.startDate || new Date();
            sub.endDate = newEnd;
            await sub.save();
          } else {
            await Subscription.create({
              photographerId: payment.photographerId,
              planId: payment.planId,
              status: "ACTIVE",
              startDate: new Date(),
              endDate: newEnd,
            });
          }
        } catch (err) {
          console.error('Failed to update subscription after payment:', err.message);
        }
      }
    } else if (state === "FAILED") {
      payment.status = "FAILED";
      payment.responseCode = payload.data.responseCode;
    } else {
      // PENDING or unknown state → keep as PENDING
      payment.status = "PENDING";
    }

    await payment.save();
    // Send notifications to photographer about payment status
    try {
      const userId = payment.photographerId;
      if (payment.status === 'COMPLETED') {
        await notifyUser(userId, 'Payment Received', `Your payment of ${payment.amount} was received.`, 'billing', { paymentId: payment._id });
      } else if (payment.status === 'FAILED') {
        await notifyUser(userId, 'Payment Failed', `Your payment of ${payment.amount} failed. Please retry.`, 'billing', { paymentId: payment._id });
      }
    } catch (err) {
      console.error('Notification send failed:', err.message);
    }
    return res.sendStatus(200);
  } catch {
    // Never expose internal errors to payment gateway
    return res.sendStatus(500);
  }
};
