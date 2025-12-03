// controllers/uploadController.js - ADD MISSING IMPORT
import { PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';  // ✅ GetObjectCommand added
import { r2 } from '../config/r2Client.js';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

export const uploadPhotos = async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ success: false, message: "No files uploaded" });
    }

    const bucket = process.env.R2_BUCKET_NAME || 'app-images-bucket';
    const uploadedUrls = [];

    for (const image of req.files) {
      const key = `images/${Date.now()}-${image.originalname}`;
      
      // 1. UPLOAD to R2
      const putCommand = new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: image.buffer,
        ContentType: image.mimetype,
      });
      await r2.send(putCommand);

      // 2. GENERATE signed URL
      const getCommand = new GetObjectCommand({ Bucket: bucket, Key: key });  // ✅ Line 30 fixed
      const signedUrl = await getSignedUrl(r2, getCommand, { expiresIn: 3600 });

      uploadedUrls.push({ key, url: signedUrl, size: image.size });
    }

    res.json({ success: true, urls: uploadedUrls, count: uploadedUrls.length });
  } catch (error) {
    console.error('R2 Upload Error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};
