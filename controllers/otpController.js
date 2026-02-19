import OTP from "../models/otpModel.js";
import User from "../models/userModel.js";
import Event from "../models/eventModel.js";
import Image from "../models/Image.js";
import PaymentConfig from "../models/paymentConfigModel.js";
import { sendOTPEmail } from "../services/emailService.js";
import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";

/* =====================================================
   COMMON HELPERS (NO ROUTE CHANGE)
===================================================== */

/** Generate 6-digit OTP */
const generateOTP = () =>
  Math.floor(100000 + Math.random() * 900000).toString();

/** Prevent OTP spam (1 per minute) */
const isOtpRecentlySent = async (email, type) => {
  return OTP.findOne({
    email,
    type,
    createdAt: { $gt: new Date(Date.now() - 60 * 1000) },
  });
};

/** Save OTP (hashed, consistent everywhere) */
const saveOTP = async ({ email, otp, type, userId }) => {
  const hashedOTP = await bcrypt.hash(otp, 10);

  await OTP.deleteMany({ email, type });

  return OTP.create({
    email,
    otp: hashedOTP,
    type,
    userId,
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
  });
};

/** Verify OTP (single source of truth) */
const verifyOTP = async ({ email, otp, type }) => {
  const otpRecord = await OTP.findOne({
    email,
    type,
    verified: false,
  });

  if (!otpRecord) throw new Error("Invalid or expired OTP");

  if (new Date() > otpRecord.expiresAt) {
    await OTP.deleteOne({ _id: otpRecord._id });
    throw new Error("OTP expired");
  }

  const isMatch = await bcrypt.compare(otp, otpRecord.otp);
  if (!isMatch) throw new Error("Invalid OTP");

  otpRecord.verified = true;
  await otpRecord.save();
  await OTP.deleteOne({ _id: otpRecord._id });
};

/** JWT + Cookie (same logic everywhere) */
const issueAuthCookie = (res, user) => {
  const token = jwt.sign(
    {
      id: user._id,
      photographerId: user._id.toString(),
      role: user.role,
    },
    process.env.JWT_SECRET_KEY,
    { expiresIn: "30d" }
  );

  res.cookie("token", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    maxAge: 30 * 24 * 60 * 60 * 1000,
    path: "/",
  });

  return token; // ✅ Return token for frontend fallback
};

/* =====================================================
   LOGIN OTP
===================================================== */

export const sendLoginOTP = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email)
      return res.status(400).json({ success: false, message: "Email required" });

    const user = await User.findOne({ email });
    if (!user)
      return res.status(404).json({
        success: false,
        message: "User not found. Please sign up first.",
      });

    if (await isOtpRecentlySent(email, "login"))
      return res.status(429).json({
        success: false,
        message: "Please wait before requesting another OTP",
      });

    const otp = generateOTP();
    await saveOTP({ email, otp, type: "login" });
    await sendOTPEmail(email, otp, "login");

    res.json({ success: true, message: "OTP sent to your email" });
  } catch (err) {
    res.status(500).json({ success: false, message: "Server error" });
  }
};

export const verifyLoginOTP = async (req, res) => {
  try {
    const { email, otp } = req.body;
    if (!email || !otp)
      return res.status(400).json({ success: false, message: "Missing fields" });

    await verifyOTP({ email, otp, type: "login" });

    const user = await User.findOne({ email });
    const token = issueAuthCookie(res, user);

    res.json({
      success: true,
      message: "Login successful",
      token, // ✅ Return token
      user: {
        id: user._id,
        photographerId: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

/* =====================================================
   FORGOT PASSWORD
===================================================== */

export const sendForgotPasswordOTP = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email)
      return res.status(400).json({ success: false, message: "Email required" });

    if (await isOtpRecentlySent(email, "forgot-password"))
      return res.status(429).json({
        success: false,
        message: "Please wait before requesting another OTP",
      });

    const user = await User.findOne({ email });
    if (!user)
      return res.json({ success: true, message: "If email exists, OTP sent" });

    const otp = generateOTP();
    await saveOTP({ email, otp, type: "forgot-password" });
    await sendOTPEmail(email, otp, "forgot-password");

    res.json({ success: true, message: "If email exists, OTP sent" });
  } catch {
    res.status(500).json({ success: false, message: "Server error" });
  }
};

export const resetPassword = async (req, res) => {
  try {
    const { email, otp, newPassword } = req.body;
    if (!email || !otp || !newPassword)
      return res.status(400).json({ success: false, message: "Missing fields" });

    await verifyOTP({ email, otp, type: "forgot-password" });

    const hashedPassword = await bcrypt.hash(newPassword, 12);
    await User.updateOne({ email }, { password: hashedPassword });

    res.json({ success: true, message: "Password reset successful" });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

/* =====================================================
   SIGNUP OTP
===================================================== */

export const sendSignupOTP = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email)
      return res.status(400).json({ success: false, message: "Email required" });

    if (await User.findOne({ email }))
      return res
        .status(400)
        .json({ success: false, message: "Email already registered" });

    if (await isOtpRecentlySent(email, "signup"))
      return res.status(429).json({ success: false, message: "Please wait" });

    const otp = generateOTP();
    await saveOTP({ email, otp, type: "signup" });
    await sendOTPEmail(email, otp, "signup");

    res.json({ success: true, message: "OTP sent to email" });
  } catch {
    res.status(500).json({ success: false, message: "Server error" });
  }
};

export const verifySignupOTP = async (req, res) => {
  try {
    const { name, email, phone, password, role, otp } = req.body;
    if (!name || !email || !password || !otp)
      return res.status(400).json({ success: false, message: "Missing fields" });

    await verifyOTP({ email, otp, type: "signup" });

    const hashedPassword = await bcrypt.hash(password, 12);
    const user = await User.create({
      name,
      email,
      phone,
      password: hashedPassword,
      role: role || "photographer",
    });

    const token = issueAuthCookie(res, user);

    res.status(201).json({
      success: true,
      message: "Account created",
      token, // ✅ Return token
      user: {
        id: user._id,
        photographerId: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

/* =====================================================
   DELETE PROFILE OTP
===================================================== */

export const sendDeleteOTP = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("email");
    if (!user?.email)
      return res.status(400).json({ message: "Email not found" });

    const otp = generateOTP();
    await saveOTP({
      email: user.email,
      otp,
      type: "delete-profile",
      userId: req.user.id,
    });

    await sendOTPEmail(user.email, otp, "delete-profile");

    res.json({ success: true, message: "Delete OTP sent" });
  } catch {
    res.status(500).json({ success: false, message: "Server error" });
  }
};

export const verifyDeleteOTP = async (req, res) => {
  try {
    const { otp } = req.body;
    const user = await User.findById(req.user.id).select("email");

    await verifyOTP({ email: user.email, otp, type: "delete-profile" });

    await Event.deleteMany({ userId: req.user.id });
    await Image.deleteMany({ photographerId: req.user.id });
    await User.findByIdAndDelete(req.user.id);

    res.json({ success: true, message: "Profile deleted permanently" });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

/* =====================================================
   PAYMENT CONFIG OTP
===================================================== */

export const sendPaymentConfigOtp = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("email");
    if (!user?.email)
      return res.status(400).json({ success: false, message: "Email not found" });

    if (await isOtpRecentlySent(user.email, "payment-config-update"))
      return res.status(429).json({
        success: false,
        message: "Please wait before requesting another OTP",
      });

    const otp = generateOTP();
    await saveOTP({
      email: user.email,
      otp,
      type: "payment-config-update",
      userId: req.user.id,
    });

    await sendOTPEmail(user.email, otp, "payment-config-update");

    res.json({ success: true, message: "OTP sent to your email" });
  } catch {
    res.status(500).json({ success: false, message: "Server error" });
  }
};

export const verifyPaymentConfigOtpAndSave = async (req, res) => {
  try {
    const { otp, phonepeMerchantId, phonepeSaltKey, phonepeSaltIndex } = req.body;
    const user = await User.findById(req.user.id).select("email");

    await verifyOTP({
      email: user.email,
      otp,
      type: "payment-config-update",
    });

    let config = await PaymentConfig.findOne({ userId: req.user.id });
    if (!config) config = new PaymentConfig({ userId: req.user.id });

    if (phonepeMerchantId) config.phonepeMerchantId = phonepeMerchantId;
    if (phonepeSaltKey) config.phonepeSaltKey = phonepeSaltKey;
    config.phonepeSaltIndex = phonepeSaltIndex || "1";
    config.lastUpdated = new Date();
    await config.save();

    res.json({ success: true, message: "Payment credentials updated" });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};