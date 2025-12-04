import express from "express";
import {
  downloadSinglePhoto,
  downloadMultiplePhotos,
} from "../controllers/downloadController.js";
import { apiAuth, photographerAuth } from "../middleware/auth.js";

const downloadRoute = express.Router();

downloadRoute.get(
  "/single/:photoKey",
  apiAuth,
  photographerAuth,
  downloadSinglePhoto
);
downloadRoute.post("/bulk", apiAuth, photographerAuth, downloadMultiplePhotos);

export default downloadRoute;
