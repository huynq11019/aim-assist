import { Router } from "express";
import { telemetrySchema } from "../types.js";
import {
  getRecentSessionIds,
  getRecentTelemetry,
  getSessionAggregate,
  insertTelemetry,
} from "../repositories/telemetryRepository.js";

export const telemetryRouter = Router();

telemetryRouter.post("/", (req, res) => {
  const parseResult = telemetrySchema.safeParse(req.body);
  if (!parseResult.success) {
    res.status(400).json({ error: parseResult.error.flatten() });
    return;
  }

  insertTelemetry(parseResult.data);
  res.status(202).json({ accepted: true });
});

telemetryRouter.get("/latest", (_req, res) => {
  res.json({
    events: getRecentTelemetry(100),
  });
});

telemetryRouter.get("/sessions", (_req, res) => {
  const sessions = getRecentSessionIds(10).map((sessionId) => ({
    sessionId,
    aggregate: getSessionAggregate(sessionId),
  }));

  res.json({ sessions });
});
