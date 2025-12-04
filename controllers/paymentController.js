import axios from "axios";
import crypto from "crypto";
import dotenv from "dotenv";
dotenv.config();

import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { r2 } from "../config/r2Client.js";
import Event from "../models/eventModel.js";

export const createPaymentOrder = async (req, res) => {
  try {
    const { amount, photoKeys, eventShareCode } = req.body;

    const event = await Event.findOne({ shareCode: eventShareCode });

    if (!event || !event.isPublic) {
      return res.status(404).json({ success: false, message: "Event not found" });
    }

    const merchantTransactionId = `txn_${Date.now()}`;

    const payload = {
      merchantId: process.env.PHONEPE_MERCHANT_ID,
      merchantTransactionId,
      merchantUserId: "user_" + Date.now(),
      amount: Number(amount) * 100,
      redirectUrl: `${process.env.FRONTEND_URL}/payment/success?txn=${merchantTransactionId}`,
      redirectMode: "REDIRECT",
      callbackUrl: `${process.env.BACKEND_URL}/api/payment/callback`,
      paymentInstrument: { type: "PAY_PAGE" }
    };

    // 1️⃣ Base64
    const base64Payload = Buffer.from(JSON.stringify(payload)).toString("base64");

    // 2️⃣ Checksum = sha256(base64 + endpoint + saltKey) + ### + index
    const toSign = base64Payload + "/pg/v1/pay" + process.env.PHONEPE_SALT_KEY;
    const sha256 = crypto.createHash("sha256").update(toSign).digest("hex");
    const xVerify = sha256 + "###" + process.env.PHONEPE_SALT_INDEX;

    // 3️⃣ Final request
    const requestBody = { request: base64Payload };

    const response = await axios.post(
      `${process.env.PHONEPE_API_URL}/pg/v1/pay`,
      requestBody,
      {
        headers: {
          "Content-Type": "application/json",
          "X-VERIFY": xVerify,
          "X-MERCHANT-ID": process.env.PHONEPE_MERCHANT_ID
        }
      }
    );

    return res.json({
      success: true,
      paymentUrl: response.data.data.instrumentResponse.redirectInfo.url,
      merchantTransactionId
    });

  } catch (error) {
    console.log(error.response?.data || error);
    return res.status(500).json({ success: false, error: error.response?.data });
  }
};

export const verifyPayment = async (req, res) => {
  try {
    const { merchantTransactionId } = req.query;
    const { photoKeys } = req.body; // 👈 Now reading from body

    if (!merchantTransactionId) {
      return res.status(400).json({ success: false, message: "Missing txn id" });
    }

    // 1️⃣ PhonePe status check
    const statusEndpoint = `/pg/v1/status/${process.env.PHONEPE_MERCHANT_ID}/${merchantTransactionId}`;

    const toSign = statusEndpoint + process.env.PHONEPE_SALT_KEY;
    const sha256 = crypto.createHash("sha256").update(toSign).digest("hex");
    const xVerify = sha256 + "###" + process.env.PHONEPE_SALT_INDEX;

    const response = await axios.get(`${process.env.PHONEPE_API_URL}${statusEndpoint}`, {
      headers: { "X-VERIFY": xVerify }
    });

    const result = response.data;

    // 2️⃣ Validate Payment
    if (result.code !== "PAYMENT_SUCCESS") {
      return res.status(400).json({
        success: false,
        message: "Payment not completed",
        status: result.code
      });
    }

    // 3️⃣ Generate Signed URLs for Photos
    const downloadUrls = await Promise.all(
      photoKeys.map(async (key) => {
        const command = new GetObjectCommand({
          Bucket: process.env.R2_BUCKET_NAME,
          Key: key,
        });

        const signedUrl = await getSignedUrl(r2, command, { expiresIn: 900 });

        return { key, url: signedUrl };
      })
    );

    return res.json({
      success: true,
      paymentStatus: "COMPLETED",
      downloadUrls
    });

  } catch (error) {
    console.log(error.response?.data || error);
    return res.status(500).json({
      success: false,
      message: "Verification failed",
      error: error.response?.data || error.message
    });
  }
};
