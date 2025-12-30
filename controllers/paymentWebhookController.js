import crypto from "crypto";
import Payment from "../models/paymentModel.js";

export const phonepeWebhook = async (req, res) => {
  console.log("🔔 PhonePe webhook hit");

  try {
    const receivedChecksum = req.headers["x-verify"];
    console.log("🧾 Received checksum:", receivedChecksum);

    const base64Payload = req.body.response; // ✅ FIX HERE
    console.log("📦 Base64 payload:", base64Payload);

    if (!base64Payload) {
      console.error("❌ No base64 payload found");
      return res.sendStatus(400);
    }

    const calculatedChecksum =
      crypto
        .createHash("sha256")
        .update(base64Payload + process.env.PHONEPE_SALT_KEY)
        .digest("hex") +
      "###" +
      process.env.PHONEPE_SALT_INDEX;

    console.log("🔐 Calculated checksum:", calculatedChecksum);

    if (receivedChecksum !== calculatedChecksum) {
      console.error("❌ CHECKSUM MISMATCH");
      return res.sendStatus(401);
    }

    console.log("✅ Checksum verified");

    const decoded = Buffer.from(base64Payload, "base64").toString();
    console.log("📜 Decoded payload:", decoded);

    const payload = JSON.parse(decoded);
    const { merchantTransactionId, amount, state } = payload.data;

    console.log("💳 Transaction:", merchantTransactionId);
    console.log("📌 State:", state);

    const payment = await Payment.findOne({ merchantTransactionId });
    if (!payment) {
      console.warn("⚠️ Payment not found in DB");
      return res.sendStatus(200);
    }

    if (payment.amount * 100 !== amount) {
      payment.status = "FAILED";
      await payment.save();
      return res.sendStatus(200);
    }

    if (state === "COMPLETED") {
      payment.status = "COMPLETED";
      payment.completedAt = new Date();
      console.log("✅ Payment marked COMPLETED");
    } else {
      payment.status = "FAILED";
      console.log("❌ Payment marked FAILED");
    }

    await payment.save();
    console.log("💾 Payment saved");

    return res.sendStatus(200);
  } catch (err) {
    console.error("🔥 Webhook error:", err);
    return res.sendStatus(500);
  }
};
