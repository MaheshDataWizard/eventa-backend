import express from "express";
import { publicGallery } from "../controllers/publicController.js";

const publicRouter = express.Router();

publicRouter.get("/gallery/:shareCode", publicGallery);

export default publicRouter;
