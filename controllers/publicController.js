import { ListObjectsV2Command, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { r2 } from "../config/r2Client.js";
import Event from "../models/eventModel.js";

export const publicGallery = async (req, res) => {
  try {
    const { shareCode } = req.params;
    const bucketName = process.env.R2_BUCKET_NAME;

    console.log("Fetching public gallery for shareCode:", shareCode);

    // ✅ Verify event exists, is public, AND belongs to photographer
    const event = await Event.findOne({
      shareCode,
      isPublic: true,
    }).populate("photographerId", "name");

    if (!event) {
      console.log("Event not found for shareCode:", shareCode);
      return res.status(404).json({
        success: false,
        message: "Event not found or not public",
      });
    }

    console.log("Event found:", event.eventName, "Photographer:", event.photographerId?.name);

    const photographerId = event.photographerId._id.toString();
    const eventId = event._id.toString();

    // ✅ EXACT photographer + event prefix
    const prefix = `photographers/${photographerId}/events/${eventId}/`;
    console.log("R2 prefix:", prefix, "Bucket:", bucketName);

    const command = new ListObjectsV2Command({
      Bucket: bucketName,
      Prefix: prefix,
    });

    const data = await r2.send(command);
    console.log("R2 list result, contents count:", data.Contents?.length || 0);

    const images = [];

    if (data.Contents) {
      // Generate signed URLs for photographer's event photos only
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

    console.log("Generated signed URLs for", images.length, "images");

    return res.json({
      success: true,
      event: {
        shareCode,
        eventName: event.eventName,
        photographer: event.photographerId.name,
        photosCount: event.photosCount,
      },
      images,
    });
  } catch (error) {
    console.error("Public gallery error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};
