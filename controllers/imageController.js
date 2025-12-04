import { ListObjectsV2Command } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { r2 } from "../config/r2Client.js";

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
