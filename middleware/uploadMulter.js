import multer from "multer";

// Store files in memory (buffer)
const storage = multer.memoryStorage();

export const upload = multer({ storage });
