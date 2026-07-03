// controllers/uploadController.js - Direct-to-R2 upload system
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { r2 } from "../config/r2Client.js";
import Event from "../models/eventModel.js";
import Image from "../models/Image.js";
import { applyUploadUsage } from "../services/quotaService.js";

// Generate signed URLs for direct R2 upload
export const generateUploadUrls = async (req, res) => {
  try {
    const { eventId, files } = req.body;
    const photographerId = req.user.id;

    if (!eventId || !files || !Array.isArray(files) || files.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Event ID and files array required"
      });
    }

    if (files.length > 1000) {
      return res.status(400).json({
        success: false,
        message: "Maximum 1000 files per batch"
      });
    }

    // Validate file types and sizes
    for (const file of files) {
      if (!file.name || !file.size || !file.type) {
        return res.status(400).json({
          success: false,
          message: "Each file must have name, size, and type"
        });
      }

      if (!file.type.startsWith('image/')) {
        return res.status(400).json({
          success: false,
          message: `Invalid file type: ${file.type}. Only images allowed.`
        });
      }

      const maxSize = parseInt(process.env.MAX_FILE_SIZE_MB || '50') * 1024 * 1024;
      if (file.size > maxSize) {
        return res.status(400).json({
          success: false,
          message: `File ${file.name} exceeds maximum size of ${process.env.MAX_FILE_SIZE_MB || '50'}MB`
        });
      }
    }

    // Verify event exists and user owns it
    const event = await Event.findById(eventId);
    if (!event) {
      return res.status(404).json({
        success: false,
        message: "Event not found"
      });
    }

    if (event.photographerId.toString() !== photographerId) {
      return res.status(403).json({
        success: false,
        message: "Access denied. You are not assigned to this event."
      });
    }

    const bucketName = process.env.R2_BUCKET_NAME;
    const cdnBaseUrl = process.env.R2_CDN_URL || `https://${bucketName}.r2.cloudflarestorage.com`;
    const r2Folder = event._id.toString();
    const uploadUrls = [];
    const imageRecords = [];

    // Generate signed URLs and create image records
    for (const file of files) {
      const timestamp = Date.now();
      const randomId = Math.random().toString(36).substring(2, 15);
      const key = `photographers/${photographerId}/events/${r2Folder}/${timestamp}_${randomId}_${file.name}`;

      // Create signed PUT URL
      const command = new PutObjectCommand({
        Bucket: bucketName,
        Key: key,
        ContentType: file.type,
        ContentLength: file.size,
        // Add cache control for CDN
        CacheControl: 'max-age=31536000', // 1 year
      });

      const signedUrl = await getSignedUrl(r2, command, {
        expiresIn: parseInt(process.env.SIGNED_URL_EXPIRY || '3600') // 1 hour default
      });

      // Create image record in database
      const imageRecord = new Image({
        eventId: event._id,
        photographerId,
        filename: `${timestamp}_${randomId}_${file.name}`,
        originalName: file.name,
        mimeType: file.type,
        size: file.size,
        r2Key: key,
        r2Url: `https://${bucketName}.r2.cloudflarestorage.com/${key}`,
        cdnUrl: `${cdnBaseUrl}/${key}`,
        uploadStatus: 'pending'
      });

      await imageRecord.save();
      imageRecords.push(imageRecord);

      uploadUrls.push({
        id: imageRecord._id,
        signedUrl,
        publicUrl: imageRecord.cdnUrl,
        key
      });
    }

    return res.status(200).json({
      success: true,
      message: `Generated ${files.length} upload URLs`,
      data: {
        eventId,
        uploadUrls,
        expiresIn: parseInt(process.env.SIGNED_URL_EXPIRY || '3600')
      }
    });

  } catch (error) {
    console.error("Error generating upload URLs:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to generate upload URLs",
      error: error.message
    });
  }
};

export const confirmUploads = async (req, res) => {
  try {
    const { uploadResults } = req.body;
    const photographerId = req.user.id;

    if (!uploadResults?.length) {
      return res.status(400).json({ success: false, message: "uploadResults array required" });
    }

    // 1. Process ALL images in parallel, collect metrics
    const processPromises = uploadResults.map(async (result) => {
      const image = await Image.findById(result.id);
      
      if (!image || image.photographerId.toString() !== photographerId) {
        return { id: result.id, success: false, error: "Image not found or access denied" };
      }

      if (result.success) {
        await image.markCompleted();
        return { 
          id: result.id, 
          success: true, 
          publicUrl: image.cdnUrl,
          eventId: image.eventId,
          size: image.size || 0  // Assuming image has size field
        };
      } else {
        await image.markFailed(result.error || "Upload failed");
        return { id: result.id, success: false, error: result.error || "Upload failed" };
      }
    });

    const results = await Promise.all(processPromises);
    
    // 2. Calculate totals and group by eventId (if multiple events)
    const eventMetrics = {};
    let totalSuccess = 0;
    let totalFail = 0;

    results.forEach((result) => {
      if (result.success) {
        totalSuccess++;
        const eventId = result.eventId;
        eventMetrics[eventId] = eventMetrics[eventId] || { photosCount: 0, totalSizeInBytes: 0 };
        eventMetrics[eventId].photosCount += 1;
        eventMetrics[eventId].totalSizeInBytes += result.size;
      } else {
        totalFail++;
      }
    });

    // 3. SINGLE BATCH UPDATE - One write per unique event
    const eventUpdatePromises = Object.entries(eventMetrics).map(async ([eventId, metrics]) => {
      const totalSizeInGB = metrics.totalSizeInBytes / (1024 ** 3);
      return Event.findByIdAndUpdate(eventId, {
        $inc: { 
          photosCount: metrics.photosCount, 
          totalEventSize: totalSizeInGB 
        }
      });
    });

    await Promise.all(eventUpdatePromises);  // Parallel event updates [web:15]

    // 4. Update global storage usage counters for the photographer
    const totalAddedBytes = Object.values(eventMetrics).reduce((s, m) => s + (m.totalSizeInBytes || 0), 0);
    if (totalAddedBytes > 0 && totalSuccess > 0) {
      try {
        await applyUploadUsage(photographerId, totalAddedBytes, totalSuccess);
      } catch (err) {
        console.error("Failed to apply upload usage:", err);
      }
    }
    return res.status(200).json({
      success: true,
      message: `Processed ${uploadResults.length} uploads: ${totalSuccess} successful, ${totalFail} failed`,
      data: {
        results,
        summary: {
          total: uploadResults.length,
          successful: totalSuccess,
          failed: totalFail,
          eventsUpdated: Object.keys(eventMetrics).length
        }
      }
    });

  } catch (error) {
    console.error("Error confirming uploads:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to confirm uploads",
      error: error.message
    });
  }
};

// Get upload status for an event
export const getUploadStatus = async (req, res) => {
  try {
    const { eventId } = req.params;
    const photographerId = req.user.id;

    // Verify event ownership
    const event = await Event.findById(eventId);
    if (!event || event.photographerId.toString() !== photographerId) {
      return res.status(403).json({
        success: false,
        message: "Access denied"
      });
    }

    const stats = await Image.getEventStats(eventId);

    return res.status(200).json({
      success: true,
      data: {
        eventId,
        stats,
        totalPhotos: event.photosCount
      }
    });

  } catch (error) {
    console.error("Error getting upload status:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to get upload status",
      error: error.message
    });
  }
};
