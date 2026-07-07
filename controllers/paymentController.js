import Event from "../models/eventModel.js";
import Payment from "../models/paymentModel.js";
import PaymentConfig from "../models/paymentConfigModel.js";
import Plan from "../models/planModel.js";
import crypto from "crypto";
import axios from "axios";
import mongoose from "mongoose";


export const createPaymentOrder = async (req, res) => {
  try {
    const { amount, photoKeys, eventShareCode, paymentMethod } = req.body;

    if (!amount || amount <= 0 || !photoKeys?.length) {
      return res.status(400).json({ success: false, message: "Invalid payment data" });
    }

    const event = await Event.findOne({ shareCode: eventShareCode, isPublic: true });
    if (!event) {
      return res.status(404).json({ success: false, message: "Event not found" });
    }

    // ✅ Fetch photographer payment config
    const paymentConfig = await PaymentConfig.findOne({
      userId: event.photographerId,
      isActive: true,
    });

    if (!paymentConfig) {
      return res.status(400).json({
        success: false,
        message: "Photographer payment configuration not found",
      });
    }

    const merchantTransactionId = `MT_${Date.now()}`;

    await Payment.create({
      merchantTransactionId,
      eventId: event._id,
      photographerId: event.photographerId,
      amount,
      photoKeys,
      paymentMethod,
      purpose: "event",
      status: "PENDING",
    });

    const payload = {
      merchantId: paymentConfig.phonepeMerchantId,
      merchantTransactionId,
      merchantUserId: "guest-user",
      amount: amount * 100,
      redirectUrl: `${process.env.PHONEPE_REDIRECT_URL}?txn=${merchantTransactionId}`,
      redirectMode: "REDIRECT",
      callbackUrl: process.env.PHONEPE_WEBHOOK_URL,
      paymentInstrument: { type: "PAY_PAGE" },
    };

    const base64Payload = Buffer.from(JSON.stringify(payload)).toString("base64");

    const checksum =
      crypto
        .createHash("sha256")
        .update(base64Payload + "/pg/v1/pay" + paymentConfig.phonepeSaltKey)
        .digest("hex") +
      "###" +
      process.env.PHONEPE_SALT_INDEX;

    const response = await axios.post(
      `${process.env.PHONEPE_BASE_URL}/pg/v1/pay`,
      { request: base64Payload },
      { headers: { "X-VERIFY": checksum, "Content-Type": "application/json" } }
    );

    return res.json({
      success: true,
      redirectUrl: response.data.data.instrumentResponse.redirectInfo.url,
    });
  } catch (err) {
    console.error("Create order error:", err);
    res.status(500).json({ success: false, message: "Payment initiation failed" });
  }
};

export const createSubscriptionOrder = async (req, res) => {
  try {
    const userId = req.user.id;
    const { planId, paymentMethod } = req.body;

    if (!planId || !paymentMethod) {
      return res.status(400).json({ success: false, message: "Plan and payment method are required" });
    }

    const plan = await Plan.findById(planId);
    if (!plan || !plan.isActive || plan.priceCents <= 0) {
      return res.status(400).json({ success: false, message: "Invalid plan" });
    }

    const paymentConfig = await PaymentConfig.findOne({
      userId,
      isActive: true,
    });

    if (!paymentConfig) {
      return res.status(400).json({ success: false, message: "Payment configuration is incomplete" });
    }

    const merchantTransactionId = `MSUB_${Date.now()}`;
    const amount = plan.priceCents / 100;

    await Payment.create({
      merchantTransactionId,
      photographerId: userId,
      planId: plan._id,
      amount,
      paymentMethod,
      purpose: "subscription",
      status: "PENDING",
    });

    const payload = {
      merchantId: paymentConfig.phonepeMerchantId,
      merchantTransactionId,
      merchantUserId: userId.toString(),
      amount: amount * 100,
      redirectUrl: `${process.env.PHONEPE_REDIRECT_URL}?txn=${merchantTransactionId}`,
      redirectMode: "REDIRECT",
      callbackUrl: process.env.PHONEPE_WEBHOOK_URL,
      paymentInstrument: { type: "PAY_PAGE" },
    };

    const base64Payload = Buffer.from(JSON.stringify(payload)).toString("base64");

    const checksum =
      crypto
        .createHash("sha256")
        .update(base64Payload + "/pg/v1/pay" + paymentConfig.phonepeSaltKey)
        .digest("hex") +
      "###" +
      process.env.PHONEPE_SALT_INDEX;

    const response = await axios.post(
      `${process.env.PHONEPE_BASE_URL}/pg/v1/pay`,
      { request: base64Payload },
      { headers: { "X-VERIFY": checksum, "Content-Type": "application/json" } }
    );

    return res.json({
      success: true,
      redirectUrl: response.data.data.instrumentResponse.redirectInfo.url,
    });
  } catch (err) {
    console.error("Create subscription order error:", err);
    res.status(500).json({ success: false, message: "Subscription payment initiation failed" });
  }
};

export const getPaymentStatus = async (req, res) => {
  const payment = await Payment.findOne({
    merchantTransactionId: req.params.merchantTransactionId
  });

  if (!payment) {
    return res.status(404).json({ success: false, status: "NOT_FOUND" });
  }

  return res.json({
    success: true,
    status: payment.status // PENDING | COMPLETED | FAILED
  });
};

export const getEarnings = async (req, res) => {
  try {
    const photographerId = req.user.id;

    const earnings = await Payment.aggregate([
      {
        $match: {
          photographerId: new mongoose.Types.ObjectId(photographerId),
          status: "COMPLETED",
        },
      },
      {
        $group: {
          _id: "$eventId",
          totalAmount: { $sum: "$amount" },
          paymentCount: { $sum: 1 },
          imagesDownloaded: { $sum: "$imagesCount" },
          lastPaymentDate: { $max: "$completedAt" },
        },
      },
      {
        $lookup: {
          from: "events",
          localField: "_id",
          foreignField: "_id",
          as: "event",
        },
      },
      { $unwind: "$event" },
      {
        $project: {
          eventId: "$_id",
          eventName: "$event.eventName",
          totalAmount: 1,
          paymentCount: 1,
          imagesDownloaded: 1,
          lastPaymentDate: 1,
        },
      },
      { $sort: { lastPaymentDate: -1 } },
    ]);
// Added comment
    const totals = await Payment.aggregate([
      {
        $match: {
          photographerId: new mongoose.Types.ObjectId(photographerId),
        },
      },
      {
        $group: {
          _id: null,
          totalEarnings: {
            $sum: {
              $cond: [{ $eq: ["$status", "COMPLETED"] }, "$amount", 0],
            },
          },
          totalPayments: {
            $sum: { $cond: [{ $eq: ["$status", "COMPLETED"] }, 1, 0] },
          },
          totalFailedPayments: {
            $sum: { $cond: [{ $eq: ["$status", "FAILED"] }, 1, 0] },
          },
          totalImagesDownloaded: {
            $sum: {
              $cond: [{ $eq: ["$status", "COMPLETED"] }, "$imagesCount", 0],
            },
          },
        },
      },
    ]);

    res.json({
      success: true,
      earnings,
      ...totals[0],
    });
  } catch {
    res.status(500).json({ success: false });
  }
};
