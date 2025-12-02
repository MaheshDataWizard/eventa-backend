import express from "express";
import Event from "../models/Event.js";

const router = express.Router();

// Create Event
router.post("/create", async (req, res) => {
  try {
    const newEvent = await Event.create(req.body);
    res.json({ message: "Event created successfully", event: newEvent });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Get all events
router.get("/", async (req, res) => {
  const events = await Event.find();
  res.json(events);
});

export default router;
