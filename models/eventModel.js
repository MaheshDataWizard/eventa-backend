import mongoose from "mongoose";

const eventSchema = new mongoose.Schema({
  photographerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  eventName: { type: String, required: true },
  eventDate: { type: Date },
  location: { type: String },
  description: { type: String },
  upiId: { type: String, required: true }, 
  shareCode: { 
    type: String, 
    unique: true, 
    default: () => `event_${Math.random().toString(36).slice(2, 8)}`
  },
  isPublic: { type: Boolean, default: true },
  photosCount: { type: Number, default: 0 },
  totalEventSize: { type: Number, default: 0 },
}, { timestamps: true });

const Event = mongoose.model("Event", eventSchema);
export default Event;
