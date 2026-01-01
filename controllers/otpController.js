import OTP from "../models/otpModel.js";
import User from "../models/userModel.js";
import { sendOTPEmail } from "../services/emailService.js";
import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import Event from "../models/eventModel.js";
import Image from "../models/Image.js";
import PaymentConfig from '../models/paymentConfigModel.js';

/**
 * Generate a 6-digit numeric OTP as string
 */
const generateOTP = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

/**
 * Prevent OTP spam:
 * Checks if an OTP was created in the last 60 seconds
 */
const checkRecentOtp = async (email, type) => {
  const recentOtp = await OTP.findOne({
    email,
    type,
    createdAt: { $gt: new Date(Date.now() - 60 * 1000) }, // last 1 minute
  });

  return !!recentOtp; // returns true or false
};

/**
 * SEND LOGIN OTP
 */
export const sendLoginOTP = async (req, res) => {
  try {
    const { email } = req.body;

    // Validate input
    if (!email) {
      return res.status(400).json({
        success: false,
        message: "Email is required",
      });
    }

    // Check if user exists
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found. Please sign up first.",
      });
    }

    // Rate limiting: block OTP resend within 1 minute
    if (await checkRecentOtp(email, "login")) {
      return res.status(429).json({
        success: false,
        message: "Please wait before requesting another OTP",
      });
    }

    // Generate OTP and hash it before saving
    const otp = generateOTP();
    const hashedOTP = await bcrypt.hash(otp, 10);

    // Remove old login OTPs
    await OTP.deleteMany({ email, type: "login" });

    // Save new OTP
    await OTP.create({
      email,
      otp: hashedOTP,
      type: "login",
      expiresAt: new Date(Date.now() + 10 * 60 * 1000), // 10 minutes
    });

    // Send OTP email
    await sendOTPEmail(email, otp, "login");

    return res.status(200).json({
      success: true,
      message: "OTP sent to your email",
    });
  } catch (error) {
    console.error("Send Login OTP Error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

/**
 * VERIFY LOGIN OTP
 */
export const verifyLoginOTP = async (req, res) => {
  try {
    const { email, otp } = req.body;

    // Validate input
    if (!email || !otp) {
      return res.status(400).json({
        success: false,
        message: "Email and OTP are required",
      });
    }

    // Fetch OTP record (do NOT search by otp because it is hashed)
    const otpRecord = await OTP.findOne({
      email,
      type: "login",
      verified: false,
    });

    if (!otpRecord) {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired OTP",
      });
    }

    // Check expiry
    if (new Date() > otpRecord.expiresAt) {
      await OTP.deleteOne({ _id: otpRecord._id });
      return res.status(400).json({
        success: false,
        message: "OTP has expired",
      });
    }

    // Compare entered OTP with hashed OTP
    const isMatch = await bcrypt.compare(otp, otpRecord.otp);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: "Invalid OTP",
      });
    }

    // Mark OTP as verified
    otpRecord.verified = true;
    await otpRecord.save();

    // Fetch user
    const user = await User.findOne({ email });

    // Generate JWT token
    const photographerId = user._id.toString();
    const token = jwt.sign(
      { id: user._id, photographerId, role: user.role },
      process.env.JWT_SECRET_KEY,
      { expiresIn: "30d" }
    );

    // Set auth cookie
    res.cookie("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
      maxAge: 30 * 24 * 60 * 60 * 1000,
    });

    // Delete OTP after successful use
    await OTP.deleteOne({ _id: otpRecord._id });

    return res.status(200).json({
      success: true,
      message: "Login successful",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        photographerId,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("Verify Login OTP Error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

/**
 * SEND FORGOT PASSWORD OTP
 */
export const sendForgotPasswordOTP = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        message: "Email is required",
      });
    }

    // Do not reveal if user exists (security)
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(200).json({
        success: true,
        message: "If the email exists, OTP has been sent",
      });
    }

    // Rate limit
    if (await checkRecentOtp(email, "forgot-password")) {
      return res.status(429).json({
        success: false,
        message: "Please wait before requesting another OTP",
      });
    }

    const otp = generateOTP();
    const hashedOTP = await bcrypt.hash(otp, 10);

    await OTP.deleteMany({ email, type: "forgot-password" });

    await OTP.create({
      email,
      otp: hashedOTP,
      type: "forgot-password",
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    });

    await sendOTPEmail(email, otp, "forgot-password");

    return res.status(200).json({
      success: true,
      message: "If the email exists, OTP has been sent",
    });
  } catch (error) {
    console.error("Forgot Password OTP Error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

/**
 * RESET PASSWORD USING OTP
 */
export const resetPassword = async (req, res) => {
  try {
    const { email, otp, newPassword } = req.body;

    if (!email || !otp || !newPassword) {
      return res.status(400).json({
        success: false,
        message: "All fields are required",
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters",
      });
    }

    const otpRecord = await OTP.findOne({
      email,
      type: "forgot-password",
      verified: false,
    });

    if (!otpRecord) {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired OTP",
      });
    }

    if (new Date() > otpRecord.expiresAt) {
      await OTP.deleteOne({ _id: otpRecord._id });
      return res.status(400).json({
        success: false,
        message: "OTP has expired",
      });
    }

    const isMatch = await bcrypt.compare(otp, otpRecord.otp);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: "Invalid OTP",
      });
    }

    // Hash and update new password
    const hashedPassword = await bcrypt.hash(newPassword, 12);
    await User.updateOne({ email }, { password: hashedPassword });

    // Mark OTP used
    otpRecord.verified = true;
    await otpRecord.save();
    await OTP.deleteOne({ _id: otpRecord._id });

    return res.status(200).json({
      success: true,
      message: "Password reset successful",
    });
  } catch (error) {
    console.error("Reset Password Error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

// Prevent OTP spam (1 OTP / minute)
const isOtpRecentlySent = async (email, type) => {
  return await OTP.findOne({
    email,
    type,
    createdAt: { $gt: new Date(Date.now() - 60 * 1000) },
  });
};

/* ----------------------- SIGNUP OTP ----------------------- */

/**
 * STEP 1: Send Signup OTP
 */
export const sendSignupOTP = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email)
      return res.status(400).json({ success: false, message: "Email required" });

    // Prevent duplicate accounts
    const existingUser = await User.findOne({ email });
    if (existingUser)
      return res.status(400).json({ success: false, message: "Email already registered" });

    // Rate limit
    if (await isOtpRecentlySent(email, "signup"))
      return res.status(429).json({ success: false, message: "Please wait before retrying" });

    const otp = generateOTP();
    const hashedOtp = await bcrypt.hash(otp, 10);

    await OTP.deleteMany({ email, type: "signup" });

    await OTP.create({
      email,
      otp: hashedOtp,
      type: "signup",
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    });

    await sendOTPEmail(email, otp, "signup");

    res.status(200).json({ success: true, message: "OTP sent to email" });
  } catch (err) {
    console.error("Signup OTP Error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

/**
 * STEP 2: Verify OTP & Create User
 */
export const verifySignupOTP = async (req, res) => {
  try {
    const { name, email, phone, password, role, otp } = req.body;

    if (!email || !otp || !password || !name)
      return res.status(400).json({ success: false, message: "Missing fields" });

    const otpRecord = await OTP.findOne({
      email,
      type: "signup",
      verified: false,
    });

    if (!otpRecord)
      return res.status(400).json({ success: false, message: "Invalid or expired OTP" });

    if (new Date() > otpRecord.expiresAt) {
      await OTP.deleteOne({ _id: otpRecord._id });
      return res.status(400).json({ success: false, message: "OTP expired" });
    }

    const isValid = await bcrypt.compare(otp, otpRecord.otp);
    if (!isValid)
      return res.status(400).json({ success: false, message: "Invalid OTP" });

    otpRecord.verified = true;
    await otpRecord.save();

    const hashedPassword = await bcrypt.hash(password, 12);

    const user = await User.create({
      name,
      email,
      phone,
      password: hashedPassword,
      role: role || "photographer",
    });

    const photographerId = user._id.toString();

    const token = jwt.sign(
      { id: user._id, photographerId, role: user.role },
      process.env.JWT_SECRET_KEY,
      { expiresIn: "30d" }
    );

    res.cookie("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
      maxAge: 30 * 24 * 60 * 60 * 1000,
    });

    await OTP.deleteMany({ email, type: "signup" });

    res.status(201).json({
      success: true,
      message: "Account created",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        photographerId,
        role: user.role,
      },
    });
  } catch (err) {
    console.error("Verify Signup OTP Error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};


export const sendDeleteOTP = async (req, res) => {
  try {
    const userId = req.user.id;
    
    // Fetch email from DB
    const user = await User.findById(userId).select('email');
    const email = user?.email;
    
    if (!email) {
      return res.status(400).json({ message: "User email not found" });
    }
    
    // Clean old delete OTPs
    await OTP.deleteMany({ email, type: 'delete-profile', verified: false });
    
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
    
    const savedOtp = await OTP.create({
      email,
      otp,
      type: 'delete-profile',
      expiresAt,
      verified: false
    });
    
    await sendOTPEmail(email, otp, 'delete-profile');
    
    res.json({ 
      success: true, 
      message: "Delete OTP sent to your email" 
    });
  } catch (error) {
    console.error('sendDeleteOTP error:', error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

export const verifyDeleteOTP = async (req, res) => {
  try {
    const { otp } = req.body;
    const userId = req.user.id;
    
    // Fetch email from DB
    const user = await User.findById(userId).select('email');
    const email = user?.email;
    
    if (!email) {
      return res.status(400).json({ message: "User email not found" });
    }
    
    const deleteOtp = await OTP.findOne({
      email,
      type: 'delete-profile',
      otp,
      verified: false,
      expiresAt: { $gt: new Date() }
    });
    
    if (!deleteOtp) {
      return res.status(400).json({ 
        success: false, 
        message: "Invalid or expired OTP" 
      });
    }
    
    // Mark OTP as verified
    await OTP.findByIdAndUpdate(deleteOtp._id, { verified: true });
    
    // CASCADE DELETE
    await Event.deleteMany({ userId });
    await Image.deleteMany({ photographerId: userId });
    await User.findByIdAndDelete(userId);
    
    res.json({ success: true, message: "Profile deleted permanently" });
  } catch (error) {
    console.error('verifyDeleteOTP error:', error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

export const sendPaymentConfigOtp = async (req, res) => {
  try {
    const userId = req.user.id;
    
    // Fetch email from DB
    const user = await User.findById(userId).select('email');
    const email = user?.email;
    
    if (!email) {
      return res.status(400).json({ 
        success: false, 
        message: "User email not found" 
      });
    }

    // Rate limit: prevent spam (your existing pattern)
    if (await checkRecentOtp(email, 'payment-config-update')) {
      return res.status(429).json({
        success: false,
        message: "Please wait before requesting another OTP",
      });
    }

    // Generate & hash OTP (your existing pattern)
    const otp = generateOTP();
    const hashedOTP = await bcrypt.hash(otp, 10);

    // Clean old payment OTPs (your existing pattern)
    await OTP.deleteMany({ email, type: "payment-config-update" });

    // Save hashed OTP (your existing pattern)
    await OTP.create({
      email,
      otp: hashedOTP,  // ✅ HASHED like all your other OTPs
      type: "payment-config-update",
      userId: req.user.id,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    });

    // Use YOUR existing email service (not sendEmail)
    await sendOTPEmail(email, otp, "payment-config-update");

    res.json({ 
      success: true, 
      message: "OTP sent to your email" 
    });
  } catch (error) {
    console.error('sendPaymentConfigOtp error:', error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

export const verifyPaymentConfigOtpAndSave = async (req, res) => {
  try {
    const { otp, phonepeMerchantId, phonepeSaltKey, phonepeSaltIndex } = req.body;
    const userId = req.user.id;

    // Fetch user email (your existing pattern)
    const user = await User.findById(userId).select('email');
    const email = user?.email;
    
    if (!email) {
      return res.status(400).json({ message: "User email not found" });
    }

    if (!otp) {
      return res.status(400).json({
        success: false,
        message: "OTP is required",
      });
    }

    // Find unverified OTP record (your existing pattern)
    const otpRecord = await OTP.findOne({
      email,
      type: "payment-config-update",
      verified: false,
    });

    if (!otpRecord) {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired OTP",
      });
    }

    // Check expiry (your existing pattern)
    if (new Date() > otpRecord.expiresAt) {
      await OTP.deleteOne({ _id: otpRecord._id });
      return res.status(400).json({
        success: false,
        message: "OTP has expired",
      });
    }

    // Compare PLAIN OTP with HASHED OTP (your existing pattern)
    const isMatch = await bcrypt.compare(otp, otpRecord.otp);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: "Invalid OTP",
      });
    }

    // Mark as verified (your existing pattern)
    otpRecord.verified = true;
    await otpRecord.save();

    // Save payment config
    let config = await PaymentConfig.findOne({ userId });
    if (!config) {
      config = new PaymentConfig({ userId });
    }

    if (phonepeMerchantId) config.phonepeMerchantId = phonepeMerchantId;
    if (phonepeSaltKey) config.phonepeSaltKey = phonepeSaltKey;
    config.phonepeSaltIndex = phonepeSaltIndex || '1';
    config.lastUpdated = new Date();
    await config.save();

    // Clean up used OTP
    await OTP.deleteOne({ _id: otpRecord._id });

    res.json({
      success: true,
      message: 'Payment credentials updated',
      config: {
        _id: config._id,
        phonepeMerchantId: config.phonepeMerchantId,
        phonepeSaltIndex: config.phonepeSaltIndex,
        isActive: config.isActive,
        lastUpdated: config.lastUpdated,
      },
    });
  } catch (err) {
    console.error('verifyPaymentConfigOtpAndSave error:', err);
    res.status(500).json({
      success: false,
      message: 'Server error',
    });
  }
};
