import express from "express";
import { login, register, getProfile, logout } from "../controllers/userController.js";
import { apiAuth } from "../middleware/auth.js";
const userRouter = express.Router();

userRouter.post("/register", register);
userRouter.post("/login", login);
userRouter.get("/profile", apiAuth, getProfile);
userRouter.post("/logout", apiAuth, logout);
export default userRouter;
