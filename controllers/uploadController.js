// controllers/uploadController.js - UPDATED FOR eventId (MongoDB _id)
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { r2 } from "../config/r2Client.js";
import Event from "../models/eventModel.js";

export const uploadPhotos = async (req, res) => {
  try {
    const photographerId = req.user.id;
    const eventId = req.body.eventId;  // MongoDB _id, use eventId now
    const files = req.files;
    
    if (!files || files.length === 0) {
      return res.status(400).json({ success: false, message: "No files uploaded" });
    }

    if (!eventId) {
      return res.status(400).json({ success: false, message: "Event ID required" });
    }

    // Find event by MongoDB _id 
    const event = await Event.findById(eventId);

    if (!event) {
      return res.status(404).json({
        success: false,
        message: "Event not found",
      });
    }

    // Verify photographer owns this event
    if (event.photographerId.toString() !== photographerId) {
      return res.status(403).json({
        success: false,
        message: "Access denied. You are not assigned to this event.",
      });
    }

    const bucketName = process.env.R2_BUCKET_NAME;
    const uploadedUrls = [];
    
    // Use eventId as folder name for R2 keys
    const r2Folder = event._id.toString();

    // Upload photos to R2
    for (const file of files) {
      const key = `photographers/${photographerId}/events/${r2Folder}/${Date.now()}_${file.originalname}`;

      const command = new PutObjectCommand({
        Bucket: bucketName,
        Key: key,
        Body: file.buffer,
        ContentType: file.mimetype,
      });

      await r2.send(command);

      // Generate signed URL for preview (valid 1 hour)
      const signedUrl = await getSignedUrl(
        r2,
        new PutObjectCommand({
          Bucket: bucketName,
          Key: key,
        }),
        { expiresIn: 3600 }
      );

      uploadedUrls.push({
        key,
        url: signedUrl,
        originalName: file.originalname,
      });
    }

    // Increment photo count in event
    await Event.findByIdAndUpdate(event._id, {
      $inc: { photosCount: files.length },
    });

    return res.status(201).json({
      success: true,
      message: `${files.length} photos uploaded successfully`,
      photos: uploadedUrls,
      r2Prefix: `photographers/${photographerId}/events/${r2Folder}/`,
    });
  } catch (error) {
    console.error("UPLOAD ERROR:", error);
    return res.status(500).json({
      success: false,
      message: "Something went wrong during upload.",
      error: error.message,
    });
  }
};
