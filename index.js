import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import connectDB from "./config/db.js";
import userRouter from "./routes/userRoutes.js";
import cookieParser from "cookie-parser"
import uploadRoutes from "./routes/uploadRoutes.js";
import imageRouter from "./routes/imageRoutes.js";
import uploadRouter from "./routes/uploadRoutes.js";

dotenv.config();
connectDB();

const app = express();

app.use(
  cors({
    origin: "http://localhost:5173",
    credentials: true,
  })
);



// console.log('R2 Credentials:', {
//   accountId: process.env.R2_ACCOUNT_ID?.substring(0, 8) + '...',
//   accessKeyId: process.env.R2_ACCESS_KEY_ID?.substring(0, 8) + '...',
//   hasSecret: !!process.env.R2_SECRET_ACCESS_KEY,
//   endpoint: process.env.R2_ENDPOINT
// });

app.use(express.json());
app.use(cookieParser())
// Protect all API routes
// API Routes
app.use('/api/upload', uploadRouter); 
app.use("/api/user", userRouter);
app.use("/api/images", imageRouter);
// Start Server
app.listen(process.env.PORT, () => {
  console.log(`Server running on port ${process.env.PORT}`);
});
