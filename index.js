// server.js - FIXED VERSION (TOP)
import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import connectDB from "./config/db.js";
import userRouter from "./routes/userRoutes.js";
import cookieParser from "cookie-parser";
import imageRouter from "./routes/imageRoutes.js";
import uploadRouter from "./routes/uploadRoutes.js";
import eventRouter from "./routes/eventRoutes.js";
import publicRouter from "./routes/publicRoutes.js";
import paymentRouter from "./routes/paymentRoutes.js";
import downloadRoute from "./routes/downloadRoutes.js";
import planRouter from "./routes/planRoutes.js";
import publicPlanRouter from "./routes/publicPlanRoutes.js";
import subscriptionRouter from "./routes/subscriptionRoutes.js";
import adminRouter from "./routes/adminRoutes.js";
import roleRouter from "./routes/roleRoutes.js";
import adminAuthRouter from "./routes/adminAuthRoutes.js";
dotenv.config();
connectDB();

const app = express();

app.use(
  cors({
    origin: [process.env.FRONTEND_URL, process.env.ADMIN_FRONTEND_URL, "http://localhost:5173", "http://localhost:4173"],
    credentials: true,
  })
);


app.use(express.json());
app.use(cookieParser());

// Routes
app.get("/", (req, res) => {
  res.send("Bhai Its Working");
});

app.use("/api/user", userRouter);
app.use("/api/auth", adminAuthRouter);
app.use("/api/events", eventRouter);
app.use("/api/upload", uploadRouter);
app.use("/api/images", imageRouter);
app.use("/api/public", publicRouter);
app.use("/api/payment", paymentRouter);
app.use("/api/download", downloadRoute);
app.use("/api/plans", publicPlanRouter);
app.use("/api/admin/plans", planRouter);
app.use("/api/admin/subscriptions", subscriptionRouter);
app.use("/api/admin", adminRouter);
app.use("/api/admin/roles", roleRouter);

app.listen(process.env.PORT, () => {
  // Server started
});
