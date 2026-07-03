import express from "express";
import { login, getProfile, logout } from "../controllers/userController.js";
import { sendForgotPasswordOTP, resetPassword } from "../controllers/otpController.js";
import { apiAuth } from "../middleware/auth.js";

const router = express.Router();

router.post("/login", login);
router.post("/send-forgot-password-otp", sendForgotPasswordOTP);
router.post("/reset-password", resetPassword);
router.get("/check-auth", apiAuth, getProfile);
router.post("/logout", logout);

export default router;
