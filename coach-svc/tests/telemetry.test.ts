import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { telemetrySchema } from "../src/types.js";

let telemetryRepository: typeof import("../src/repositories/telemetryRepository.js");

beforeAll(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "aim-coach-telemetry-"));
  process.env.AIM_DATA_DIR = dir;
  telemetryRepository = await import("../src/repositories/telemetryRepository.js");
});

describe("telemetryRepository", () => {
  it("persists telemetry events and aggregates sessions", () => {
    const now = new Date();
    const basePayload = {
      sessionId: "session-1",
      timestamp: now.toISOString(),
      metrics: {
        fps: 120,
        latencyCaptureMs: 2,
        latencyInferenceMs: 4,
        latencyTrackingMs: 1,
        latencyOverlayMs: 1,
        onTargetRate: 0.75,
        arrowActiveTime: 0.5,
        hintsSpoken: 1,
      },
      drillReport: {
        drillId: "dot-grid",
        durationSeconds: 30,
        flickError: 1.2,
        trackingError: 0.8,
      },
    };

    const event = telemetrySchema.parse(basePayload);
    telemetryRepository.insertTelemetry(event);

    const recent = telemetryRepository.getRecentTelemetry();
    expect(recent).toHaveLength(1);
    expect(recent[0].sessionId).toBe("session-1");

    const aggregate = telemetryRepository.getSessionAggregate("session-1");
    expect(aggregate).toBeDefined();
    expect(aggregate?.avgFps).toBeCloseTo(120);
  });
});
