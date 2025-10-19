import { beforeEach, describe, expect, it, vi } from "vitest";
import { useStore } from "../store";

const mockProfile = {
  id: "p1",
  name: "Test Profile",
  game: "AimLab",
  sensitivity: { dpi: 800, hipfire: 1.12, ads: 0.9 },
  deadZonePx: 12,
  onTargetEpsilonPx: 6,
  holdMillis: 140,
  detectionScoreThreshold: 0.35,
  detectionIouThreshold: 0.45,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

const mockTelemetry = [
  {
    sessionId: "s1",
    timestamp: new Date().toISOString(),
    metrics: {
      fps: 120,
      latencyCaptureMs: 2,
      latencyInferenceMs: 4,
      latencyTrackingMs: 1,
      latencyOverlayMs: 1,
      onTargetRate: 0.8,
      arrowActiveTime: 0.5,
      hintsSpoken: 2,
    },
  },
];

const mockSessions = [
  {
    sessionId: "s1",
    aggregate: {
      frames: 2400,
      avgFps: 119.8,
      avgLatencyCapture: 2.1,
      avgLatencyInference: 4.0,
      avgLatencyTracking: 1.1,
      avgLatencyOverlay: 1.0,
      meanOnTargetRate: 0.78,
      totalArrowActiveTime: 120,
      totalHintsSpoken: 12,
    },
  },
];

vi.mock("../api", () => ({
  fetchProfiles: vi.fn().mockResolvedValue([mockProfile]),
  fetchTelemetry: vi.fn().mockResolvedValue(mockTelemetry),
  fetchSessions: vi.fn().mockResolvedValue(mockSessions),
  saveProfile: vi.fn().mockResolvedValue(mockProfile),
  fetchSessionReport: vi.fn(),
}));

const storeApi = useStore;

beforeEach(() => {
  storeApi.setState((state) => ({
    ...state,
    profiles: [],
    telemetry: [],
    sessions: [],
    calibration: {
      step: 1,
      total: 3,
      instruction: "Measure your physical DPI and confirm in the settings panel.",
      completed: false,
    },
  }));
});

describe("useStore", () => {
  it("advances calibration steps", () => {
    const { advanceCalibration, calibration } = storeApi.getState();
    expect(calibration.step).toBe(1);
    advanceCalibration();
    expect(storeApi.getState().calibration.step).toBe(2);
  });

  it("refreshes data from the service", async () => {
    await storeApi.getState().refreshAll();
    const state = storeApi.getState();
    expect(state.profiles).toHaveLength(1);
    expect(state.telemetry).toHaveLength(1);
    expect(state.sessions).toHaveLength(1);
    expect(state.status.service).toBe("connected");
  });
});

