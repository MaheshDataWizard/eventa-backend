// controllers/fetchImages.js - SIGNED URL VERSION
import { ListObjectsV2Command, GetObjectCommand } from '@aws-sdk/client-s3';
import { r2 } from '../config/r2Client.js';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

export const fetchImages = async (req, res) => {
  try {
    const { bucket = 'app-images-bucket', prefix = '' } = req.query;
    
    const listCommand = new ListObjectsV2Command({
      Bucket: bucket,
      Prefix: prefix,
      MaxKeys: 100
    });
    
    const listResult = await r2.send(listCommand);
    
    const images = await Promise.all(
      (listResult.Contents || []).map(async (obj) => {
        // Generate signed URL (valid 1 hour)
        const getCommand = new GetObjectCommand({ 
          Bucket: bucket, 
          Key: obj.Key 
        });
        
        const signedUrl = await getSignedUrl(r2, getCommand, { expiresIn: 3600 });
        
        return {
          key: obj.Key,
          size: obj.Size,
          lastModified: obj.LastModified,
          url: signedUrl  // ✅ Direct image URL for <img src>
        };
      })
    );
    
    res.json({ success: true, images });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
