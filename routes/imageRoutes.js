import express from "express";
import { fetchImages, deleteImage, deleteImages } from "../controllers/imageController.js";
import { apiAuth, photographerAuth } from "../middleware/auth.js";

const router = express.Router();

// GET /api/images/:eventId - fetch images for event
router.get("/:eventId", apiAuth, photographerAuth, fetchImages);

// DELETE /api/images/bulk - bulk delete (body: { ids: [] } or { keys: [] })
router.delete("/bulk", apiAuth, photographerAuth, deleteImages);

// DELETE /api/images/:id - delete single image by image id
router.delete("/:id", apiAuth, photographerAuth, deleteImage);

export default router;
