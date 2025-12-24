import mongoose from "mongoose";

const paymentSchema = new mongoose.Schema({
  merchantTransactionId: { type: String, required: true, unique: true },
  eventId: { type: mongoose.Schema.Types.ObjectId, ref: "Event", required: true },
  photographerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  amount: { type: Number, required: true },
  photoKeys: [{ type: String }],
  paymentMethod: { type: String, enum: ['phonepe', 'gpay'], required: true },
  status: { type: String, enum: ['PENDING', 'COMPLETED', 'FAILED'], default: 'PENDING' },
  completedAt: { type: Date }
}, { timestamps: true });

// Index for faster queries
paymentSchema.index({ photographerId: 1, createdAt: -1 });
paymentSchema.index({ eventId: 1, status: 1 });

const Payment = mongoose.model("Payment", paymentSchema);
export default Payment;