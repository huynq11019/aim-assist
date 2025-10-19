# Aim Assist Coach Architecture Notes

This document summarises the working scaffold and highlights integration points for completing the implementation.

## Core Runtime

- **Capture**: Windows builds use a DXGI/GDI hybrid (Desktop Duplication fallback) to grab frames, convert to BGRA buffers, and feed the processing pipeline. Stubs exist for other platforms.
- **Inference**: ONNX Runtime (CPU by default) executes a YOLO-style detector; preprocessing resizes BGRA frames to the model's NCHW input and post-processing performs score filtering plus NMS.
- **Tracking**: ByteTrack-inspired greedy IoU assignment with persistent IDs (`track_id`) and EWMA-based delta filtering. Dead-zone, epsilon, and detection thresholds derive from profile JSON.
- **Overlay**: Layered transparent window renders guidance arrows and on-target rings via direct pixel writes, avoiding input injection. Message pumping keeps the window responsive without owning the main loop.
- **Voice**: Windows SAPI is invoked asynchronously with rate limiting; other platforms fall back to console logging until native TTS integration is provided.

### Planned Upgrades

1. Add DirectML/CUDA execution providers and async inference to raise throughput.
2. Integrate recoil ghost rendering by sampling weapon patterns (`patterns/*.json`).
3. Add named-pipe/gRPC IPC so external clients can control capture, reload profiles, and push drill events.
4. Expand multi-platform support (Metal/MetalKit overlay on macOS, Vulkan + PipeWire capture on Linux).

## Coach Service

- **Stack**: Express, better-sqlite3, Zod validation, Pino logging.
- **Persistence**: Profiles, telemetry events, and drill reports persist in SQLite (WAL). Aggregation queries summarise sessions and export CSV.
- **Services**: Sensitivity optimiser aggregates drill metrics; future enhancements include cm/360 conversion tables and weapon pattern management.

### Planned Upgrades

1. Add gRPC streaming for telemetry to support near-realtime dashboards.
2. Implement authentication for optional cloud sync endpoints.
3. Extend reports with derived metrics (e.g., flick vs. tracking error deltas) and attach drill recordings.

## Desktop UI

- **Shell**: Electron main process orchestrates a preloaded renderer; IPC hooks expose app metadata.
- **Renderer**: React + Zustand manage state, with panels for status, calibration steps, drill presets, and telemetry insights. Axios drives service calls.
- **Testing**: Vitest exercises the store logic; extend with Testing Library for component coverage and Playwright for smoke tests.

### Planned Upgrades

1. Wire the UI to the upcoming IPC bridge to control the core runtime directly.
2. Replace simulated drill launches with actual service commands and overlay previews.
3. Add charting (Recharts/Chart.js) for telemetry trends and sensitivity comparisons.

## Testing Strategy

- **Core**: `ctest` harness currently validates tracker/delta maths; expand with GoogleTest for Kalman, configuration loaders, and pipeline timing checks.
- **Coach Service**: Vitest covers repositories; add Supertest-based API integration and contract tests once gRPC endpoints land.
- **UI**: Maintain Vitest store/component tests; add Playwright flows for calibration and telemetry export.

## Security & Compliance

- Overlay remains draw-only; no input injection or process tampering.
- Telemetry stays local by default; cloud sync must be opt-in with clear anonymisation.
- Users remain responsible for verifying compliance with individual game ToS.
