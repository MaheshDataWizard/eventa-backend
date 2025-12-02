import mongoose from "mongoose";

const eventSchema = new mongoose.Schema({
  eventName: { type: String, required: true },
  eventDate: { type: String, required: true },
  venue: { type: String, required: true },
  photographerName: { type: String },
  imageUrls: [String],
  timestamp: { type: Date, default: Date.now }
});

export default mongoose.model("Event", eventSchema);
