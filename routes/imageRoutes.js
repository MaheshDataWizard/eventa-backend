import express from "express";
import { fetchImages } from "../controllers/imageController.js";
import { apiAuth, photographerAuth } from "../middleware/auth.js";

const router = express.Router();

// GET /api/images/:eventId - fetch images for event
router.get("/:eventId", apiAuth, photographerAuth, fetchImages);

export default router;
