import { z } from "zod";

export const profileSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  game: z.string().min(1),
  sensitivity: z.object({
    dpi: z.number().positive(),
    hipfire: z.number().positive(),
    ads: z.number().positive().optional(),
  }),
  deadZonePx: z.number().nonnegative(),
  onTargetEpsilonPx: z.number().positive(),
  holdMillis: z.number().positive(),
  detectionScoreThreshold: z.number().min(0).max(1).default(0.35),
  detectionIouThreshold: z.number().min(0).max(1).default(0.45),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type Profile = z.infer<typeof profileSchema>;

export const telemetrySchema = z.object({
  sessionId: z.string().min(1),
  timestamp: z.string().datetime(),
  metrics: z.object({
    fps: z.number().nonnegative(),
    latencyCaptureMs: z.number().nonnegative(),
    latencyInferenceMs: z.number().nonnegative(),
    latencyTrackingMs: z.number().nonnegative(),
    latencyOverlayMs: z.number().nonnegative(),
    onTargetRate: z.number().min(0).max(1),
    arrowActiveTime: z.number().nonnegative(),
    hintsSpoken: z.number().int().nonnegative(),
  }),
  drillReport: z
    .object({
      drillId: z.string(),
      durationSeconds: z.number().positive(),
      flickError: z.number().nonnegative(),
      trackingError: z.number().nonnegative(),
    })
    .optional(),
});

export type TelemetryEvent = z.infer<typeof telemetrySchema>;
