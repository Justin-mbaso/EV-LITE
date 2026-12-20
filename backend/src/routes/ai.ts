import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { carRecognitionRouter } from "./ai/carRecognition.js";
import { carAdvisorRouter } from "./ai/carAdvisor.js";
import { chargingStationsRouter } from "./ai/chargingStations.js";

import { advisorConversationsRouter } from "./ai/advisorConversations.js";

export const router = Router();

// Retire the legacy free-form chat endpoint. It accepted client-selected
// models and system messages and bypassed persistent conversation controls.
router.post("/chat", requireAuth, (_req, res) =>
  res.status(410).json({
    error: "This chat endpoint is retired. Use authenticated advisor conversations.",
    code: "ADVISOR_CHAT_ENDPOINT_RETIRED",
  })
);

// Car recognition routes
router.use("/car-recognition", carRecognitionRouter);

// Car advisor routes
router.use("/advisor/conversations", advisorConversationsRouter);
router.use("/advisor", carAdvisorRouter);

// Charging stations routes
router.use("/charging-stations", chargingStationsRouter);
