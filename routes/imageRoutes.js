import express from "express";
import { fetchImages } from "../controllers/fetchImages.js";

const imageRouter = express.Router();

imageRouter.get("/", fetchImages);
export default imageRouter;
