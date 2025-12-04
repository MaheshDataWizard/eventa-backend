import { ListObjectsV2Command } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { r2 } from "../config/r2Client.js";
import Event from "../models/eventModel.js";

export const publicGallery = async (req, res) => {
  try {
    const { shareCode } = req.params;
    const bucketName = process.env.R2_BUCKET_NAME;

    // ✅ Verify event exists, is public, AND belongs to photographer
    const event = await Event.findOne({
      shareCode,
      isPublic: true,
    }).populate("photographerId", "name");

    console.log("Line no 17 : ", event._id.toString());

    if (!event) {
      return res.status(404).json({
        success: false,
        message: "Event not found or not public",
      });
    }

    const photographerId = event.photographerId._id.toString();
    const eventId = event._id.toString();

    // ✅ EXACT photographer + event prefix
    const prefix = `photographers/${photographerId}/events/${eventId}/`;
    const command = new ListObjectsV2Command({
      Bucket: bucketName,
      Prefix: prefix,
    });

    const data = await r2.send(command);
    const images = [];

    if (data.Contents) {
      // Generate signed URLs for photographer's event photos only
      for (const obj of data.Contents) {
        const signedUrl = await getSignedUrl(
          r2,
          new ListObjectsV2Command({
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
      },
      images,
    });

    return res.json(
      { success: true, photographerId },
      {
        ...event,
      }
    );
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
