import express from "express";
import { createEvent, getEvents, deleteEvent } from "../controllers/eventController.js";
import { apiAuth, photographerAuth } from "../middleware/auth.js";

const eventRouter = express.Router();

eventRouter.post("/", apiAuth, photographerAuth, createEvent);
eventRouter.get("/", apiAuth, photographerAuth, getEvents);
eventRouter.delete("/:eventId", apiAuth, photographerAuth, deleteEvent);

export default eventRouter;
