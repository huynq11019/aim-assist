import axios from "axios";

const API_BASE = process.env.COACH_API_BASE ?? "http://localhost:4000";

const client = axios.create({
  baseURL: API_BASE,
  timeout: 3000,
});

export interface ServiceProfile {
  id: string;
  name: string;
  game: string;
  sensitivity: {
    dpi: number;
    hipfire: number;
    ads?: number;
  };
  deadZonePx: number;
  onTargetEpsilonPx: number;
  holdMillis: number;
  detectionScoreThreshold: number;
  detectionIouThreshold: number;
  createdAt: string;
  updatedAt: string;
}

export interface TelemetryMetrics {
  fps: number;
  latencyCaptureMs: number;
  latencyInferenceMs: number;
  latencyTrackingMs: number;
  latencyOverlayMs: number;
  onTargetRate: number;
  arrowActiveTime: number;
  hintsSpoken: number;
}

export interface TelemetryEvent {
  sessionId: string;
  timestamp: string;
  metrics: TelemetryMetrics;
}

export interface SessionAggregate {
  sessionId: string;
  aggregate?: {
    frames: number;
    avgFps: number;
    avgLatencyCapture: number;
    avgLatencyInference: number;
    avgLatencyTracking: number;
    avgLatencyOverlay: number;
    meanOnTargetRate: number;
    totalArrowActiveTime: number;
    totalHintsSpoken: number;
  } | null;
}

export async function fetchProfiles(): Promise<ServiceProfile[]> {
  const { data } = await client.get<{ profiles: ServiceProfile[] }>("/profiles");
  return data.profiles;
}

export async function saveProfile(profile: ServiceProfile): Promise<ServiceProfile> {
  const { data } = await client.post<ServiceProfile>("/profiles", profile);
  return data;
}

export async function fetchTelemetry(): Promise<TelemetryEvent[]> {
  const { data } = await client.get<{ events: TelemetryEvent[] }>("/telemetry/latest");
  return data.events;
}

export async function fetchSessions(): Promise<SessionAggregate[]> {
  const { data } = await client.get<{ sessions: SessionAggregate[] }>("/telemetry/sessions");
  return data.sessions;
}

export async function fetchSessionReport(sessionId: string): Promise<Blob> {
  const { data } = await client.get(`/reports/session/${sessionId}/export.csv`, { responseType: "blob" });
  return data as Blob;
}
