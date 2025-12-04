// // routes/upload.js - CORRECTED
// import express from "express";
// import { upload } from "../middleware/uploadMulter.js";
// import { uploadPhotos } from "../controllers/uploadController.js";

// const uploadRouter = express.Router();

// uploadRouter.post("/", upload.array("images", 20), uploadPhotos); 

// export default uploadRouter;

// routes/uploadRoutes.js
import express from "express";
import { uploadPhotos } from "../controllers/uploadController.js";
import { apiAuth, photographerAuth } from "../middleware/auth.js";
import { upload } from "../middleware/uploadMulter.js";

const router = express.Router();

router.post("/", 
  apiAuth, 
  photographerAuth, 
  upload.array("images", 20), // Max 20 photos
  uploadPhotos
);

export default router;
