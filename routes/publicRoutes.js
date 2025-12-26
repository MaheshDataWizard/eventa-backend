import express from "express";
import { publicGallery, photographerGallery } from "../controllers/publicController.js";
import { apiAuth, photographerAuth } from "../middleware/auth.js";

const publicRouter = express.Router();

publicRouter.get("/gallery/:shareCode", publicGallery);                           // ✅ No auth
publicRouter.get("/private/:shareCode", apiAuth, photographerAuth, photographerGallery); // ✅ Full auth


export default publicRouter;
