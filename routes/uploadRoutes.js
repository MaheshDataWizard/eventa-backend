import express from "express";
import { uploadPhotos } from "../controllers/uploadController.js";
import { apiAuth, photographerAuth } from "../middleware/auth.js";
import { upload } from "../middleware/uploadMulter.js";

const router = express.Router();

router.post("/:id", 
  apiAuth, 
  photographerAuth, 
  upload.array("images", 20), // Max 20 photos
  uploadPhotos
);

export default router;
