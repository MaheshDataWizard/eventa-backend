// routes/upload.js - CORRECTED
import express from "express";
import { upload } from "../middleware/uploadMulter.js";
import { uploadPhotos } from "../controllers/uploadController.js";

const uploadRouter = express.Router();

uploadRouter.post("/", upload.array("images", 20), uploadPhotos); 

export default uploadRouter;
