import { db } from "../db.js";
import { TelemetryEvent } from "../types.js";

const insertTelemetryStmt = db.prepare(`
INSERT INTO telemetry_events
  (session_id, timestamp, fps, latency_capture_ms, latency_inference_ms, latency_tracking_ms, latency_overlay_ms, on_target_rate, arrow_active_time, hints_spoken)
VALUES
  (@sessionId, @timestamp, @fps, @latencyCaptureMs, @latencyInferenceMs, @latencyTrackingMs, @latencyOverlayMs, @onTargetRate, @arrowActiveTime, @hintsSpoken)
`);

const insertDrillStmt = db.prepare(`
INSERT INTO drill_reports (session_id, drill_id, duration_seconds, flick_error, tracking_error)
VALUES (@sessionId, @drillId, @durationSeconds, @flickError, @trackingError)
`);

const recentTelemetryStmt = db.prepare(`
SELECT * FROM telemetry_events
ORDER BY timestamp DESC
LIMIT ? OFFSET 0
`);

const sessionAggregateStmt = db.prepare(`
SELECT
  session_id as sessionId,
  COUNT(*) as frames,
  AVG(fps) as avgFps,
  AVG(latency_capture_ms) as avgLatencyCapture,
  AVG(latency_inference_ms) as avgLatencyInference,
  AVG(latency_tracking_ms) as avgLatencyTracking,
  AVG(latency_overlay_ms) as avgLatencyOverlay,
  AVG(on_target_rate) as meanOnTargetRate,
  SUM(arrow_active_time) as totalArrowActiveTime,
  SUM(hints_spoken) as totalHintsSpoken
FROM telemetry_events
WHERE session_id = ?
GROUP BY session_id
`);

const recentSessionsStmt = db.prepare(`
SELECT session_id as sessionId, MAX(timestamp) as latest
FROM telemetry_events
GROUP BY session_id
ORDER BY latest DESC
LIMIT ?
`);

export function insertTelemetry(event: TelemetryEvent): void {
  insertTelemetryStmt.run({
    sessionId: event.sessionId,
    timestamp: event.timestamp,
    fps: event.metrics.fps,
    latencyCaptureMs: event.metrics.latencyCaptureMs,
    latencyInferenceMs: event.metrics.latencyInferenceMs,
    latencyTrackingMs: event.metrics.latencyTrackingMs,
    latencyOverlayMs: event.metrics.latencyOverlayMs,
    onTargetRate: event.metrics.onTargetRate,
    arrowActiveTime: event.metrics.arrowActiveTime,
    hintsSpoken: event.metrics.hintsSpoken,
  });

  if (event.drillReport) {
    insertDrillStmt.run({
      sessionId: event.sessionId,
      drillId: event.drillReport.drillId,
      durationSeconds: event.drillReport.durationSeconds,
      flickError: event.drillReport.flickError,
      trackingError: event.drillReport.trackingError,
    });
  }
}

export function getRecentTelemetry(limit = 100): TelemetryEvent[] {
  const rows = recentTelemetryStmt.all(limit) as unknown[];
  return rows.map((row: any) => ({
    sessionId: row.session_id,
    timestamp: row.timestamp,
    metrics: {
      fps: row.fps,
      latencyCaptureMs: row.latency_capture_ms,
      latencyInferenceMs: row.latency_inference_ms,
      latencyTrackingMs: row.latency_tracking_ms,
      latencyOverlayMs: row.latency_overlay_ms,
      onTargetRate: row.on_target_rate,
      arrowActiveTime: row.arrow_active_time,
      hintsSpoken: row.hints_spoken,
    },
  }));
}

export function getSessionAggregate(sessionId: string):
  | {
      sessionId: string;
      frames: number;
      avgFps: number;
      avgLatencyCapture: number;
      avgLatencyInference: number;
      avgLatencyTracking: number;
      avgLatencyOverlay: number;
      meanOnTargetRate: number;
      totalArrowActiveTime: number;
      totalHintsSpoken: number;
    }
  | undefined {
  return sessionAggregateStmt.get(sessionId);
}

export function getRecentSessionIds(limit = 5): string[] {
  const rows = recentSessionsStmt.all(limit) as { sessionId: string }[];
  return rows.map((row) => row.sessionId);
}
