# Aim Assist Coach

Aim Assist Coach is a training and live-coaching companion for FPS games. It provides guidance overlays, voice coaching, sensitivity profiling, and recoil follow-along hints without injecting input or modifying the game. The project follows the implementation spec in `Aim Assist Coach - Implementation Spec.md`.

## Repository Layout

- `core/` - C++ realtime pipeline (capture, inference, tracking, overlay, voice cues).
- `coach-svc/` - Node.js service for configs, telemetry, recoil database, and reports.
- `ui/` - Electron/React desktop application for settings, calibration, and dashboards.
- `models/` - ONNX models and metadata for target detection/tracking.
- `patterns/` - Weapon recoil pattern JSON definitions.
- `configs/` - Game, profile, and pipeline configuration files.
- `tools/` - CLI utilities for calibration, dataset tooling, and automation.
- `docs/` - Supplemental documentation (`ARCHITECTURE.md`, `USAGE.md`, ...).

## Components Overview

1. **Core Runtime**
   - Windows desktop capture via DXGI/GDI, resize, and preprocessing.
   - ONNX Runtime detector (YOLO-style outputs) with ByteTrack-style ID assignment and EWMA filtering.
   - Overlay renderer that draws guidance arrows and on-target rings using a transparent layered window.
   - Dead-zone, detection thresholds, and smoothing derive from per-profile JSON settings.
   - SAPI-powered voice coach with rate limiting (fallback to text prompts on non-Windows builds).

2. **Coach Service**
   - Express REST endpoints for profile CRUD, telemetry ingestion, session reports, and CSV export.
   - SQLite persistence (WAL mode) for profiles, telemetry events, and drill summaries.
   - Sensitivity optimizer utilities (score aggregation, recommendation scaffolding).

3. **Desktop UI**
   - Electron shell + React/Vite renderer with navigation panes.
   - Status dashboard, calibration wizard, drill configurator, and telemetry analytics views.
   - Zustand store orchestrating API calls and local UI state.

## Build & Run

Detailed step-by-step usage (Vietnamese, ASCII transcription) is documented in `docs/USAGE.md`.

### Core Runtime

```bash
cd core
cmake -B build -S .
cmake --build build
./build/aim_core_app   # (or .\build\Debug\aim_core_app.exe on Windows)
```

Set `ONNXRUNTIME_ROOT` (or toggle `AIM_ENABLE_ONNXRUNTIME=OFF` in CMake) to point at an ONNX Runtime SDK.

The core app streams desktop frames (Windows), runs the ONNX detector, renders overlay cues, and triggers SAPI voice prompts. Run tests with:

```bash
ctest --test-dir build
```

Profile JSON (for example `configs/default_profile.json`) defines `detectionScoreThreshold` and `detectionIouThreshold` (0-1) that feed ONNX post-processing.

### Coach Service

```bash
cd coach-svc
npm install
npm run dev
```

SQLite data is placed under `coach-svc/data/coach.db`. Use `npm test` to run Vitest suites covering repositories and telemetry ingestion.

### Desktop UI

```bash
cd ui
npm install
npm run dev    # launches Vite (renderer) + Electron shell
```

The renderer connects to `http://localhost:4000` by default. Use `npm test` for the Vitest/Zustand store tests.

## Recommended Next Steps

1. Add DirectML/CUDA execution provider selection and asynchronous inference to raise FPS headroom.
2. Render recoil ghost paths by parsing `patterns/*.json` and synchronising with telemetry events from the coach service.
3. Introduce an IPC/gRPC bridge between Electron and the core runtime for live control (start/stop capture, swap profiles, launch drills).
4. Extend telemetry dashboards with charts (e.g., Recharts/Chart.js) and comparative session analytics.
5. Add integration/end-to-end validation: scripted capture replay tests for the core and Playwright smoke suites for the UI.

## Status

A functional scaffold is in place: Windows capture/overlay/voice modules with ONNX-powered detection, SQLite-backed coach service, and a multi-pane desktop UI. Follow the spec for feature completion while respecting the non-automation requirement (no input injection, macros, or game binary modifications).




