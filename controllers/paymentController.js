import axios from "axios";
import crypto from "crypto";
import dotenv from "dotenv";
dotenv.config();

import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { r2 } from "../config/r2Client.js";
import Event from "../models/eventModel.js";
import Payment from "../models/paymentModel.js";

export const createPaymentOrder = async (req, res) => {
  try {
    const { amount, photoKeys, eventShareCode, paymentMethod } = req.body;

    const event = await Event.findOne({ shareCode: eventShareCode }).populate("photographerId", "name");

    if (!event || !event.isPublic) {
      return res.status(404).json({ success: false, message: "Event not found" });
    }

    if (!event.upiId) {
      return res.status(400).json({ success: false, message: "UPI ID not set for this event" });
    }

    const merchantTransactionId = `txn_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    // Create payment record
    const payment = new Payment({
      merchantTransactionId,
      eventId: event._id,
      photographerId: event.photographerId._id,
      amount,
      photoKeys,
      paymentMethod,
      status: 'PENDING'
    });

    await payment.save();

    return res.status(200).json({
      success: true,
      message: "Payment order created",
      payment: {
        merchantTransactionId,
        amount,
        upiId: event.upiId,
        photographerName: event.photographerId.name,
        eventName: event.eventName,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

export const getPaymentStatus = async (req, res) => {
  try {
    const { merchantTransactionId } = req.params;

    const payment = await Payment.findOne({ merchantTransactionId });

    if (!payment) {
      return res.status(404).json({ success: false, message: "Payment not found" });
    }

    return res.json({
      success: true,
      paymentStatus: payment.status,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

export const getEarnings = async (req, res) => {
  try {
    const photographerId = req.user.id; // Assuming user is set by auth middleware

    // Aggregate earnings by event
    const earnings = await Payment.aggregate([
      {
        $match: {
          photographerId: new require('mongoose').Types.ObjectId(photographerId),
          status: 'COMPLETED'
        }
      },
      {
        $group: {
          _id: '$eventId',
          totalAmount: { $sum: '$amount' },
          paymentCount: { $sum: 1 },
          photoCount: { $sum: { $size: '$photoKeys' } },
          lastPaymentDate: { $max: '$completedAt' }
        }
      },
      {
        $lookup: {
          from: 'events',
          localField: '_id',
          foreignField: '_id',
          as: 'event'
        }
      },
      {
        $unwind: '$event'
      },
      {
        $project: {
          eventId: '$_id',
          eventName: '$event.eventName',
          totalAmount: 1,
          paymentCount: 1,
          photoCount: 1,
          lastPaymentDate: 1
        }
      },
      {
        $sort: { lastPaymentDate: -1 }
      }
    ]);

    // Calculate total earnings
    const totalEarnings = earnings.reduce((sum, earning) => sum + earning.totalAmount, 0);

    return res.json({
      success: true,
      earnings,
      totalEarnings
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Server error" });
  }
};
