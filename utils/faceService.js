import axios from "axios";

const FACE_SERVICE_URL = "http://localhost:5001";

export const extractEmbedding = async (base64Image) => {
  const res = await axios.post(
    `${FACE_SERVICE_URL}/extract-embedding`,
    { image: base64Image },
    { timeout: 30000 }
  );
  return res.data.embedding;
};

export const extractEmbeddingFromUrl = async (imageUrl) => {
  const imageRes = await axios.get(imageUrl, {
    responseType: "arraybuffer"
  });

  const base64 = `data:image/jpeg;base64,${Buffer
    .from(imageRes.data)
    .toString("base64")}`;

  return extractEmbedding(base64);
};

export const matchFaces = async (userEmbedding, images) => {
  const payload = {
    userEmbedding,
    dbEmbeddings: images.map(img => ({
      photoId: img._id.toString(),
      faces: img.faces
    }))
  };

  const res = await axios.post(
    `${FACE_SERVICE_URL}/match-faces`,
    payload
  );

  return res.data.matchedPhotoIds;
};
