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

    const event = await Event.findOne({ shareCode: eventShareCode }).populate("photographerId", "name");

    if (!event || !event.isPublic) {
      return res.status(404).json({ success: false, message: "Event not found" });
    }

    if (!event.upiId) {
      return res.status(400).json({ success: false, message: "UPI ID not set for this event" });
    }

    const merchantTransactionId = `txn_${Date.now()}`;

    // Generate UPI payment string
    const upiString = `upi://pay?pa=${event.upiId}&pn=${event.photographerId.name}&am=${amount}&cu=INR&tn=Payment for ${event.eventName} photos&tr=${merchantTransactionId}`;

    // For QR code, you can use a library or service to generate QR from upiString
    // For now, return the UPI string

    return res.status(200).json({
      success: true,
      message: "Payment order created",
      payment: {
        upiString,
        merchantTransactionId,
        amount,
        upiId: event.upiId,
        photographerName: event.photographerId.name,
        eventName: event.eventName,
      },
    });
  } catch (error) {
    console.error("Create payment order error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

export const verifyPayment = async (req, res) => {
  try {
    const { merchantTransactionId } = req.query;
    const { photoKeys } = req.body; // 👈 Now reading from body

    if (!merchantTransactionId || !photoKeys) {
      return res.status(400).json({ success: false, message: "Missing txn id or photo keys" });
    }

    // For UPI, assume payment is successful if this endpoint is called
    // In a real app, you might want to add manual verification or store payment status

    // Generate Signed URLs for Photos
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
    console.error("Verify payment error:", error);
    return res.status(500).json({
      success: false,
      message: "Verification failed",
      error: error.message
    });
  }
};
