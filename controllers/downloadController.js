import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { r2 } from "../config/r2Client.js";

import Payment from "../models/paymentModel.js";

export const downloadAfterPayment = async (req, res) => {
  const { merchantTransactionId } = req.query;

  const payment = await Payment.findOne({
    merchantTransactionId,
    status: "COMPLETED",
  });

  if (!payment) {
    return res
      .status(403)
      .json({ success: false, message: "Payment not verified" });
  }

  const urls = await Promise.all(
    payment.photoKeys.map(async (key) => {
      const command = new GetObjectCommand({
        Bucket: process.env.R2_BUCKET_NAME,
        Key: key,
        ResponseContentDisposition: `attachment; filename="${key
          .split("/")
          .pop()}"`,
        ResponseContentType: "application/octet-stream",
      });

      const signedUrl = await getSignedUrl(r2, command, { expiresIn: 900 });
      return { key, url: signedUrl };
    })
  );

  res.json({ success: true, urls });
};

export const downloadSinglePhoto = async (req, res) => {
  try {
    const { photoKey } = req.params;
    const bucketName = process.env.R2_BUCKET_NAME;

    const command = new GetObjectCommand({
      Bucket: process.env.R2_BUCKET_NAME,
      Key: key,
      ResponseContentDisposition: `attachment; filename="${key
        .split("/")
        .pop()}"`,
      ResponseContentType: "application/octet-stream",
    });

    const signedUrl = await getSignedUrl(r2, command, { expiresIn: 900 });

    res.json({ success: true, url: signedUrl });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const downloadMultiplePhotos = async (req, res) => {
  try {
    const { photoKeys } = req.body;

    const urls = await Promise.all(
      photoKeys.map(async (key) => {
        const command = new GetObjectCommand({
          Bucket: process.env.R2_BUCKET_NAME,
          Key: key,
          ResponseContentDisposition: `attachment; filename="${key
            .split("/")
            .pop()}"`,
          ResponseContentType: "application/octet-stream",
        });

        const signedUrl = await getSignedUrl(r2, command, { expiresIn: 900 });
        return { key, url: signedUrl };
      })
    );

    res.json({ success: true, urls });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
