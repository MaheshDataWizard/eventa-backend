import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    phone: { type: String }, // Photographer contact
    password: { type: String, required: true, select: false },
    isFrozen: { type: Boolean, default: false },
    role: {
      type: String,
      enum: ["photographer", "support", "admin", "superadmin"],
      default: "photographer",
    },
  },
  { timestamps: true }
);

const User = mongoose.models.user || mongoose.model("User", userSchema);
export default User;
