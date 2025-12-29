import axios from "axios";

export const searchFace = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: "Image required" });

    const base64Image = req.file.buffer.toString("base64");

    const response = await axios.post(
      `${process.env.FACE_RECOGNITION_SERVICE_URL}/api/face/search`,
      { image: base64Image } // send as JSON
    );

    return res.json(response.data);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Face search failed" });
  }
};