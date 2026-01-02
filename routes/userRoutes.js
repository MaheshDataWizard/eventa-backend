import express from "express";
import { login, register, getProfile, logout } from "../controllers/userController.js";
import {
  sendLoginOTP,
  verifyLoginOTP,
  sendForgotPasswordOTP,
  resetPassword,
  sendSignupOTP,
  verifySignupOTP,
  sendDeleteOTP,
  verifyDeleteOTP,
} from "../controllers/otpController.js";
import { apiAuth } from "../middleware/auth.js";

const userRouter = express.Router();

// Traditional login/register (keeping for backward compatibility)
userRouter.post("/register", register);
userRouter.post("/login", login);

// OTP-based authentication
userRouter.post("/send-login-otp", sendLoginOTP);
userRouter.post("/verify-login-otp", verifyLoginOTP);
userRouter.post("/send-forgot-password-otp", sendForgotPasswordOTP);
userRouter.post("/reset-password", resetPassword);

//Sign OTP
// userRoutes.js
userRouter.post("/send-signup-otp", sendSignupOTP);
userRouter.post("/verify-signup-otp", verifySignupOTP);

//delete profile 
userRouter.post('/delete-otp', apiAuth, sendDeleteOTP);
userRouter.post('/verify-delete-otp', apiAuth, verifyDeleteOTP);

// Profile and logout
userRouter.get("/check-auth", apiAuth, getProfile);
userRouter.post("/logout", logout); // Remove apiAuth to allow logout even if token is invalid
export default userRouter;
