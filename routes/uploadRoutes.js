import express from "express";
import { upload } from "../middleware/uploadMulter.js";
import { uploadPhotos } from "../controllers/uploadController.js";

const router = express.Router();

// /api/upload
router.post("/", upload.array("photos", 20), uploadPhotos);

export default router;
