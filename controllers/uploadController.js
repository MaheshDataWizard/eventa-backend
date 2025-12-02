import axios from "axios";
import FormData from "form-data";

export const uploadPhotos = async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ success: false, message: "No files uploaded" });
    }

    const uploadedUrls = [];

    for (const image of req.files) {
      const formData = new FormData();
      formData.append("file", image.buffer, image.originalname);

      const response = await axios.post(
        `https://api.cloudflare.com/client/v4/accounts/${process.env.CF_ACCOUNT_ID}/images/v1`,
        formData,
        {
          headers: {
            Authorization: `Bearer ${process.env.CF_IMAGES_API_KEY || "ZP6G9aH4s4fNluup_zVcCpGnoe8TVwBS617yelMA"}`,
            ...formData.getHeaders()
          }
        }
      );

      uploadedUrls.push(response.data.result.variants[0]);
    }

    return res.json({
      success: true,
      urls: uploadedUrls,
    });

  } catch (err) {
    console.error("Cloudflare Upload Error:", err.response?.data || err);
    return res.status(500).json({
      success: false,
      message: "Cloudflare upload failed",
    });
  }
};
