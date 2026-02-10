import { ListObjectsV2Command, DeleteObjectCommand, DeleteObjectsCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { r2 } from "../config/r2Client.js";
import Image from "../models/Image.js";
import Event from "../models/eventModel.js";

export const fetchImages = async (req, res) => {
  try {
    const photographerId = req.user.id;
    const { eventId } = req.params;  
    const bucketName = process.env.R2_BUCKET_NAME;

    const prefix = `photographers/${photographerId}/events/${eventId}/`;  // R2 key prefix

    // List objects with prefix
    const command = new ListObjectsV2Command({
      Bucket: bucketName,
      Prefix: prefix,
    });
    const data = await r2.send(command);

    if (!data.Contents) {
      return res.status(404).json({ success: false, message: "No images found" });
    }

    // Generate signed URLs valid 15 minutes each
    const images = await Promise.all(
      data.Contents.map(async (obj) => {
        const signedUrl = await getSignedUrl(
          r2,
          new ListObjectsV2Command({
            Bucket: bucketName,
            Key: obj.Key,
          }),
          { expiresIn: 900 }
        );
        return {
          key: obj.Key,
          url: signedUrl,
          lastModified: obj.LastModified,
        };
      })
    );

    return res.json({ success: true, images });
  } catch (error) {
    console.error("Fetch images error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// DELETE single image by Image ID
export const deleteImage = async (req, res) => {
  try {
    const { id } = req.params;
    const photographerId = req.user.id;

    const image = await Image.findById(id);
    if (!image) return res.status(404).json({ success: false, message: "Image not found" });
    if (image.photographerId.toString() !== photographerId) return res.status(403).json({ success: false, message: "Access denied" });

    const bucketName = process.env.R2_BUCKET_NAME;

    // Delete from R2
    await r2.send(new DeleteObjectCommand({ Bucket: bucketName, Key: image.r2Key }));

    // Update event counters
    const sizeGB = (image.size || 0) / (1024 ** 3);
    await Event.findByIdAndUpdate(image.eventId, { $inc: { photosCount: -1, totalEventSize: -sizeGB } });

    // Remove DB record
    await Image.findByIdAndDelete(id);

    return res.json({ success: true, message: "Image deleted" });
  } catch (error) {
    console.error("Delete image error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// DELETE multiple images - expects { ids: [id1, id2, ...] }
export const deleteImages = async (req, res) => {
  try {
    const { ids, keys } = req.body;
    const photographerId = req.user.id;

    let images = [];
    if (Array.isArray(ids) && ids.length > 0) {
      images = await Image.find({ _id: { $in: ids } });
    } else if (Array.isArray(keys) && keys.length > 0) {
      images = await Image.find({ r2Key: { $in: keys } });
    } else {
      return res.status(400).json({ success: false, message: "ids or keys array required" });
    }
    if (images.length === 0) return res.status(404).json({ success: false, message: "No images found" });

    // Verify ownership
    for (const img of images) {
      if (img.photographerId.toString() !== photographerId) {
        return res.status(403).json({ success: false, message: "Access denied for one or more images" });
      }
    }

    const bucketName = process.env.R2_BUCKET_NAME;

    // Prepare delete objects
    const objects = images.map((img) => ({ Key: img.r2Key }));

    // AWS S3 DeleteObjects expects { Objects: [ {Key}, ... ] }
    await r2.send(new DeleteObjectsCommand({ Bucket: bucketName, Delete: { Objects: objects } }));

    // Update event counters grouped by eventId
    const eventMetrics = {};
    images.forEach((img) => {
      const eventId = img.eventId.toString();
      eventMetrics[eventId] = eventMetrics[eventId] || { photos: 0, size: 0 };
      eventMetrics[eventId].photos += 1;
      eventMetrics[eventId].size += (img.size || 0);
    });

    const updates = Object.entries(eventMetrics).map(([eventId, metrics]) => {
      const sizeGB = metrics.size / (1024 ** 3);
      return Event.findByIdAndUpdate(eventId, { $inc: { photosCount: -metrics.photos, totalEventSize: -sizeGB } });
    });

    await Promise.all(updates);

    // Remove image documents
    if (Array.isArray(ids) && ids.length > 0) {
      await Image.deleteMany({ _id: { $in: ids } });
    } else if (Array.isArray(keys) && keys.length > 0) {
      await Image.deleteMany({ r2Key: { $in: keys } });
    }

    return res.json({ success: true, message: `Deleted ${images.length} images` });
  } catch (error) {
    console.error("Bulk delete images error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};
