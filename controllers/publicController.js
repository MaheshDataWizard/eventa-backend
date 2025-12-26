import { ListObjectsV2Command, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { r2 } from "../config/r2Client.js";
import Event from "../models/eventModel.js";

const bucketName = process.env.R2_BUCKET_NAME; // ✅ FIXED: Define once

// ✅ PUBLIC ROUTE: No auth needed - Public events ONLY
export const publicGallery = async (req, res) => {
  try {
    const { shareCode } = req.params;

    // ✅ SIMPLE: Only public events (no owner logic needed)
    const event = await Event.findOne({ 
      shareCode, 
      isPublic: true 
    }).populate("photographerId", "name");

    if (!event) {
      return res.status(404).json({
        success: false,
        message: "Event not found or not public",
      });
    }

    // ✅ Get photos
    const photographerIdStr = event.photographerId._id.toString();
    const eventId = event._id.toString();
    const prefix = `photographers/${photographerIdStr}/events/${eventId}/`;

    const command = new ListObjectsV2Command({
      Bucket: bucketName,
      Prefix: prefix,
    });

    const data = await r2.send(command);
    const images = [];

    if (data.Contents) {
      for (const obj of data.Contents) {
        const signedUrl = await getSignedUrl(
          r2,
          new GetObjectCommand({
            Bucket: bucketName,
            Key: obj.Key,
          }),
          { expiresIn: 1800 }
        );

        images.push({
          key: obj.Key,
          url: signedUrl,
          size: obj.Size,
          lastModified: obj.LastModified,
        });
      }
    }

    return res.json({
      success: true,
      event: {
        shareCode,
        eventName: event.eventName,
        photographer: event.photographerId.name,
        photosCount: event.photosCount,
        isPublic: event.isPublic,
      },
      images,
    });
  } catch (error) {
    console.error("Public gallery error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ✅ PRIVATE ROUTE: Full auth - Owner sees ALL their events
export const photographerGallery = async (req, res) => {
  try {
    const { shareCode } = req.params;
    const photographerId = req.user.id; // ✅ Guaranteed from auth middleware

    // ✅ Owner-only: Find ANY event by owner (public/private)
    const event = await Event.findOne({ 
      shareCode,
      photographerId  // ✅ Strict owner check
    }).populate("photographerId", "name");

    if (!event) {
      return res.status(404).json({
        success: false,
        message: "Event not found",
      });
    }

    // ✅ Owner verified - get photos
    const photographerIdStr = event.photographerId._id.toString();
    const eventId = event._id.toString();
    const prefix = `photographers/${photographerIdStr}/events/${eventId}/`;

    const command = new ListObjectsV2Command({
      Bucket: bucketName,
      Prefix: prefix,
    });

    const data = await r2.send(command);
    const images = [];

    if (data.Contents) {
      for (const obj of data.Contents) {
        const signedUrl = await getSignedUrl(
          r2,
          new GetObjectCommand({
            Bucket: bucketName,
            Key: obj.Key,
          }),
          { expiresIn: 1800 }
        );

        images.push({
          key: obj.Key,
          url: signedUrl,
          size: obj.Size,
          lastModified: obj.LastModified,
        });
      }
    }

    return res.json({
      success: true,
      event: {
        shareCode,
        eventName: event.eventName,
        photographer: event.photographerId.name,
        photosCount: event.photosCount,
        isPublic: event.isPublic,
      },
      images,
    });
  } catch (error) {
    console.error("Photographer gallery error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};
