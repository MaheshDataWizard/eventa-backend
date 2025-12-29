import { PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { r2 } from "../config/r2Client.js";
import Event from "../models/eventModel.js";
import Image from "../models/Image.js";
import { extractEmbeddingFromUrl } from "../utils/faceService.js";

// Generate signed URLs for direct R2 upload
export const generateUploadUrls = async (req, res) => {
  try {
    const { eventId, files } = req.body;
    const photographerId = req.user.id;

    if (!eventId || !files || !Array.isArray(files) || files.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Event ID and files array required",
      });
    }

    if (files.length > 1000) {
      return res.status(400).json({
        success: false,
        message: "Maximum 1000 files per batch",
      });
    }

    // Validate file types and sizes
    for (const file of files) {
      if (!file.name || !file.size || !file.type) {
        return res.status(400).json({
          success: false,
          message: "Each file must have name, size, and type",
        });
      }

      if (!file.type.startsWith("image/")) {
        return res.status(400).json({
          success: false,
          message: `Invalid file type: ${file.type}. Only images allowed.`,
        });
      }

      const maxSize =
        parseInt(process.env.MAX_FILE_SIZE_MB || "50") * 1024 * 1024;
      if (file.size > maxSize) {
        return res.status(400).json({
          success: false,
          message: `File ${file.name} exceeds maximum size of ${
            process.env.MAX_FILE_SIZE_MB || "50"
          }MB`,
        });
      }
    }

    // Verify event exists and user owns it
    const event = await Event.findById(eventId);
    if (!event) {
      return res.status(404).json({
        success: false,
        message: "Event not found",
      });
    }

    if (event.photographerId.toString() !== photographerId) {
      return res.status(403).json({
        success: false,
        message: "Access denied. You are not assigned to this event.",
      });
    }

    const bucketName = process.env.R2_BUCKET_NAME;
    const cdnBaseUrl =
      process.env.R2_CDN_URL ||
      `https://${bucketName}.r2.cloudflarestorage.com`;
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
        CacheControl: "max-age=31536000", // 1 year
      });

      const signedUrl = await getSignedUrl(r2, command, {
        expiresIn: parseInt(process.env.SIGNED_URL_EXPIRY || "3600"), // 1 hour default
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
        uploadStatus: "pending",
      });

      await imageRecord.save();
      imageRecords.push(imageRecord);

      uploadUrls.push({
        id: imageRecord._id,
        signedUrl,
        publicUrl: imageRecord.cdnUrl,
        key,
      });
    }

    return res.status(200).json({
      success: true,
      message: `Generated ${files.length} upload URLs`,
      data: {
        eventId,
        uploadUrls,
        expiresIn: parseInt(process.env.SIGNED_URL_EXPIRY || "3600"),
      },
    });
  } catch (error) {
    console.error("Error generating upload URLs:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to generate upload URLs",
      error: error.message,
    });
  }
};

// Confirm successful uploads and update metadata
export const confirmUploads = async (req, res) => {
  try {
    const { uploadResults } = req.body;
    const photographerId = req.user.id;

    if (!uploadResults || !Array.isArray(uploadResults)) {
      return res.status(400).json({
        success: false,
        message: "uploadResults array required",
      });
    }

    const results = [];
    let successCount = 0;
    let failCount = 0;

    for (const result of uploadResults) {
      try {
        const image = await Image.findById(result.id);

        if (!image) {
          results.push({
            id: result.id,
            success: false,
            error: "Image record not found",
          });
          failCount++;
          continue;
        }

        // Verify ownership
        if (image.photographerId.toString() !== photographerId) {
          results.push({
            id: result.id,
            success: false,
            error: "Access denied",
          });
          failCount++;
          continue;
        }

        if (result.success) {
          await image.markCompleted();

          try {
            const embedding = await extractEmbeddingFromUrl(image.cdnUrl);

            image.faces = [{ embedding }];
            image.faceProcessed = true;
            await image.save();
          } catch (err) {
            console.warn("Face processing failed:", err.message);
          }

          // Update event photo count
          await Event.findByIdAndUpdate(image.eventId, {
            $inc: { photosCount: 1 },
          });

          results.push({
            id: result.id,
            success: true,
            publicUrl: image.cdnUrl,
          });
          successCount++;
        } else {
          await image.markFailed(result.error || "Upload failed");
          results.push({
            id: result.id,
            success: false,
            error: result.error || "Upload failed",
          });
          failCount++;
        }
      } catch (err) {
        console.error(`Error processing upload result for ${result.id}:`, err);
        results.push({
          id: result.id,
          success: false,
          error: "Internal error processing result",
        });
        failCount++;
      }
    }

    return res.status(200).json({
      success: true,
      message: `Processed ${uploadResults.length} uploads: ${successCount} successful, ${failCount} failed`,
      data: {
        results,
        summary: {
          total: uploadResults.length,
          successful: successCount,
          failed: failCount,
        },
      },
    });
  } catch (error) {
    console.error("Error confirming uploads:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to confirm uploads",
      error: error.message,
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
        message: "Access denied",
      });
    }

    const stats = await Image.getEventStats(eventId);

    return res.status(200).json({
      success: true,
      data: {
        eventId,
        stats,
        totalPhotos: event.photosCount,
      },
    });
  } catch (error) {
    console.error("Error getting upload status:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to get upload status",
      error: error.message,
    });
  }
};
