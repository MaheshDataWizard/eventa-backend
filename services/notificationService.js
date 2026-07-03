import nodemailer from "nodemailer";
import Notification from "../models/notificationModel.js";
import User from "../models/userModel.js";

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: parseInt(process.env.SMTP_PORT || "587", 10),
  secure: process.env.SMTP_SECURE === "true",
  auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined
});

export const sendInApp = async (userId, title, message, type = "info", meta = {}) => {
  const n = await Notification.create({ userId, title, message, type, meta });
  return n;
};

export const sendEmail = async (toEmail, subject, html) => {
  if (!transporter) return null;
  try {
    const info = await transporter.sendMail({
      from: process.env.SMTP_FROM || "no-reply@example.com",
      to: toEmail,
      subject,
      html
    });
    return info;
  } catch (err) {
    console.error("Email send failed:", err.message);
    return null;
  }
};

export const notifyUser = async (userId, title, message, type = "info", meta = {}) => {
  try {
    const user = await User.findById(userId).lean();
    await sendInApp(userId, title, message, type, meta);
    if (user?.email) {
      await sendEmail(user.email, title, `<p>${message}</p>`);
    }
  } catch (err) {
    console.error("notifyUser error:", err.message);
  }
};

export default { sendInApp, sendEmail, notifyUser };
