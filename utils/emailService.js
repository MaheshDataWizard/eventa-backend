import nodemailer from "nodemailer";

/**
 * Creates and returns a reusable Nodemailer transporter
 * Uses Gmail or configured email service
 */
const createTransporter = () => {
  return nodemailer.createTransport({
    service: process.env.EMAIL_SERVICE || "gmail",
    auth: {
      user: process.env.EMAIL_USER, // sender email
      pass: process.env.EMAIL_PASS, // app password
    },
  });
};

/**
 * Sends OTP email for login or forgot password
 */
export const sendOTPEmail = async (email, otp, type = "login") => {
  try {
    const transporter = createTransporter();

    // Dynamic email subject
    const subject =
      type === "forgot-password"
        ? "Password Reset OTP - Eventa.ai"
        : "Login OTP - Eventa.ai";

    // Email HTML template
    const html = `
      <div style="font-family: Arial; max-width: 600px; margin: auto;">
        <h2>Eventa.ai</h2>
        <p>Your OTP is:</p>
        <h1 style="letter-spacing: 6px;">${otp}</h1>
        <p>This OTP will expire in 10 minutes.</p>
        <p>If you didn’t request this, please ignore.</p>
      </div>
    `;

    await transporter.sendMail({
      from: `Eventa.ai <${process.env.EMAIL_USER}>`,
      to: email,
      subject,
      html,
    });

    return true;
  } catch (error) {
    console.error("Email Sending Error:", error);
    return false;
  }
};
