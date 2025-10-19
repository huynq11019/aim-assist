import { Router } from "express";
import { db } from "../db.js";

const sessionSamplesStmt = db.prepare(`
SELECT timestamp, fps, latency_capture_ms, latency_inference_ms, latency_tracking_ms, latency_overlay_ms, on_target_rate, arrow_active_time, hints_spoken
FROM telemetry_events
WHERE session_id = ?
ORDER BY timestamp ASC
`);

const drillsBySessionStmt = db.prepare(`
SELECT drill_id as drillId, duration_seconds as durationSeconds, flick_error as flickError, tracking_error as trackingError
FROM drill_reports
WHERE session_id = ?
ORDER BY id ASC
`);

export const reportsRouter = Router();

reportsRouter.get("/session/:id", (req, res) => {
  const sessionId = req.params.id;
  const samples = sessionSamplesStmt.all(sessionId);
  if (samples.length === 0) {
    res.status(404).json({ error: "session not found" });
    return;
  }

  const drills = drillsBySessionStmt.all(sessionId);
  res.json({ sessionId, samples, drills });
});

reportsRouter.get("/session/:id/export.csv", (req, res) => {
  const sessionId = req.params.id;
  const samples = sessionSamplesStmt.all(sessionId);
  if (samples.length === 0) {
    res.status(404).json({ error: "session not found" });
    return;
  }

  const headers = [
    "timestamp",
    "fps",
    "latency_capture_ms",
    "latency_inference_ms",
    "latency_tracking_ms",
    "latency_overlay_ms",
    "on_target_rate",
    "arrow_active_time",
    "hints_spoken",
  ];

  const lines = [headers.join(",")];
  for (const sample of samples as any[]) {
    lines.push(
      [
        sample.timestamp,
        sample.fps,
        sample.latency_capture_ms,
        sample.latency_inference_ms,
        sample.latency_tracking_ms,
        sample.latency_overlay_ms,
        sample.on_target_rate,
        sample.arrow_active_time,
        sample.hints_spoken,
      ].join(",")
    );
  }

  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", `attachment; filename="aim-session-${sessionId}.csv"`);
  res.send(lines.join("\n"));
});
