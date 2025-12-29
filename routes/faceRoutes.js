import express from "express";
import { searchFace } from "../controllers/faceController.js";
import { upload } from "../middleware/uploadMulter.js";

const faceRouter = express.Router();

faceRouter.post("/search", upload.single("image"), searchFace);

export default faceRouter;