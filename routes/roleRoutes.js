import express from "express";
import { apiAuth, adminAuth } from "../middleware/auth.js";
import { createRole, listRoles, assignRole } from "../controllers/roleController.js";

const router = express.Router();

router.post("/", apiAuth, adminAuth, createRole);
router.get("/", apiAuth, adminAuth, listRoles);
router.post("/assign", apiAuth, adminAuth, assignRole);

export default router;
