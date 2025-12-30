import Event from "../models/eventModel.js";
import Payment from "../models/paymentModel.js";
import crypto from "crypto";
import axios from "axios";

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

    const merchantTransactionId = `MT_${Date.now()}`;

    await Payment.create({
      merchantTransactionId,
      eventId: event._id,
      photographerId: event.photographerId,
      amount,
      photoKeys,
      paymentMethod,
      status: "PENDING",
    });

    const payload = {
      merchantId: process.env.PHONEPE_MERCHANT_ID,
      merchantTransactionId,
      merchantUserId: "guest-user",
      amount: amount * 100,
      redirectUrl: `${process.env.PHONEPE_REDIRECT_URL}?txn=${merchantTransactionId}`,
      redirectMode: "REDIRECT",
      callbackUrl: process.env.PHONEPE_WEBHOOK_URL,
      paymentInstrument: { type: "PAY_PAGE" }
    };

    const base64Payload = Buffer.from(JSON.stringify(payload)).toString("base64");

    const checksum =
      crypto
        .createHash("sha256")
        .update(base64Payload + "/pg/v1/pay" + process.env.PHONEPE_SALT_KEY)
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
