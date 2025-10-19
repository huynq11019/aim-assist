# Aim Assist Coach – Implementation Spec

> **Purpose**: A coaching overlay that provides visual/voice guidance to help players align the crosshair to targets and manage recoil **without** injecting input or modifying game behavior. Compliant with typical FPS game ToS by avoiding automation.

---

## Table of Contents

* [1. Scope & Non‑Goals](#1-scope--non-goals)
* [2. Feature Set](#2-feature-set)
* [3. System Architecture](#3-system-architecture)
* [4. Realtime Pipeline & Budgets](#4-realtime-pipeline--budgets)
* [5. Algorithms](#5-algorithms)
* [6. Data Models & Config](#6-data-models--config)
* [7. Module Breakdown](#7-module-breakdown)
* [8. API Contracts](#8-api-contracts)
* [9. Desktop Overlay Implementation](#9-desktop-overlay-implementation)
* [10. Sensitivity Optimizer](#10-sensitivity-optimizer)
* [11. Recoil Guide](#11-recoil-guide)
* [12. Calibration & Onboarding](#12-calibration--onboarding)
* [13. Logging, Telemetry, and Analytics](#13-logging-telemetry-and-analytics)
* [14. Testing Strategy](#14-testing-strategy)
* [15. Security, Privacy, ToS Considerations](#15-security-privacy-tos-considerations)
* [16. Roadmap](#16-roadmap)
* [17. Build & Run](#17-build--run)
* [18. Glossary](#18-glossary)

---

## 1. Scope & Non‑Goals

### In Scope

* **Reticle Guidance Overlay**: Visual arrow from screen center towards detected target; green ring cue when on‑target.
* **Voice Coaching**: Periodic hints ("left a bit", "slightly up") with rate limiting.
* **Target Detection/Tracking**: Lightweight model for head/torso; high‑FPS tracking.
* **Sensitivity Optimizer**: Sens profiling (flick vs tracking), per‑game FOV conversion, cm/360 computation.
* **Recoil Guide (Feed‑Forward)**: Display a ghost path to follow when firing; no mouse control.
* **Drill/Practice Mode**: Off‑game trainer to practice aim with synthetic targets.
* **Config Profiles**: Per‑game, per‑weapon JSON; multiple assistance profiles.

### Non‑Goals

* No input injection, aim locking, or macro firing.
* No process injection or game binary modifications.
* No networked data scraping from protected game memory.

---

## 2. Feature Set

1. **Reticle Guidance**

   * Head/Torso detection → compute (\Delta = (x_t,y_t) - (x_c,y_c)).
   * Dead‑zone avoid jitter; arrow length proportional to distance.
   * On‑target cue (green ring) when (|\Delta| < \varepsilon) for (t_{hold}) ms.

2. **Sensitivity Optimizer**

   * Measure reaction time, micro‑adjust error, flick error.
   * eDPI, cm/360, FOV conversion between games.
   * Recommend profiles: **Flick**, **Hybrid**, **Tracking**.

3. **Recoil Guide**

   * Weapon patterns parameterized by time steps (dx,dy,dt).
   * Lead time (e.g., 120–180 ms) to render ghost path ahead of player’s pull.

4. **Drill Mode**

   * Dot grid, moving targets, peek/strafe simulator.
   * Export session reports.

---

## 3. System Architecture

```
+-----------------------------+        +---------------------+
|  Display Capture (DXGI/SC) |  FPS→  |  CV Inference (ONNX)|
+-----------------------------+        +----------+----------+
                                                 |
                                         +-------v--------+
                                         |  Multi-Object |
                                         |  Tracking     |
                                         +-------+-------+
                                                 |
                                         +-------v--------+
                                         | Delta Filter   |
                                         | (EWMA/Kalman)  |
                                         +-------+--------+
                                                 |
                                         +-------v--------+
                                         | Overlay Render |
                                         | (DX11/Metal)   |
                                         +-------+--------+
                                                 |
                                         +-------v--------+
                                         | Voice Coach    |
                                         +----------------+
```

**Processes**:

* `core` (C++/Rust): capture, inference (ONNX Runtime), tracking, overlay.
* `coach-svc` (Node/FastAPI): configs, telemetry, recoil DB, reports.
* `ui` (Electron/React): settings, calibration, dashboards.

Inter‑proc comms: gRPC/IPC over named pipes (Windows) or domain sockets (macOS/Linux).

---

## 4. Realtime Pipeline & Budgets

| Stage               | Target Time (per frame @1080p) |
| ------------------- | ------------------------------ |
| Capture             | 1.5–3.0 ms                     |
| Preprocess (resize) | 0.6–1.0 ms                     |
| Inference (tiny)    | 3.0–6.0 ms (CUDA/DirectML)     |
| Tracking            | 0.4–0.8 ms                     |
| Filtering           | 0.1–0.3 ms                     |
| Overlay Render      | 0.4–1.0 ms                     |
| **Total**           | **~6–12 ms** (≈ 80–160 FPS)    |

Hardware: i5/Ryzen5+, GTX 1660 / RX 580+ or iGPU with DirectML.

---

## 5. Algorithms

### 5.1 Target Selection

* Score = `w_center * (1 - d_norm) + w_head * is_head + w_track * iou_prev`.
* Choose max score above threshold; else no guidance.

### 5.2 Delta Filtering

* EWMA: `delta_f = α*delta + (1-α)*delta_f_prev`, α∈[0.5,0.8].
* Optional: 2D Kalman with constant velocity model to stabilize motion.

### 5.3 Cue Logic

* Dead‑zone `r_dz` to suppress tiny wobbles.
* On‑target when `||delta_f|| < ε` for `t_hold` ms → show ring for `t_ring` ms.
* Voice hint throttled by `t_voice_min` (e.g., 1500 ms).

### 5.4 Sensitivity Optimization

* Grid search around current sens ±15% with 7–9 samples.
* Objective: `J = λ1*MSE_micro + λ2*MSE_flick + λ3*RT` (normalize each term).

### 5.5 Recoil Ghost

* Preload weapon pattern `[(dx,dy,dt)]`.
* When firing detected → integrate pattern ahead by `t_lead`, draw ghost polyline.

---

## 6. Data Models & Config

### 6.1 Global Config (`config.json`)

```json
{
  "display": {"width": 1920, "height": 1080, "fps": 120},
  "game": "valorant",
  "fov": 103,
  "sensitivity": {"dpi": 800, "in_game": 0.35, "cm_per_360": 33.2},
  "assist": {
    "dead_zone_px": 18,
    "on_target_eps_px": 6,
    "hold_ms": 140,
    "ring_ms": 220,
    "max_arrow_pct": 0.06,
    "voice_rate_limit_ms": 1500
  },
  "model": {"engine": "onnx", "path": "models/yolo_head_torso.onnx", "score_thr": 0.35},
  "tracking": {"type": "bytetrack", "max_age": 20},
  "recoil": {"lead_ms": 150, "ghost_strength": 0.7,
    "weapons": {"vandal": "patterns/vandal.json"}}
}
```

### 6.2 Recoil Pattern Schema

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "RecoilPattern",
  "type": "object",
  "properties": {
    "weapon": {"type": "string"},
    "ticks": {
      "type": "array",
      "items": {"type": "object", "properties": {
        "dt": {"type": "number"},
        "dx": {"type": "number"},
        "dy": {"type": "number"}
      }, "required": ["dt","dx","dy"]}
    }
  },
  "required": ["weapon","ticks"]
}
```

### 6.3 Session Log (SQLite)

* `sessions(id, started_at, game, fov, dpi, in_game_sens)`
* `events(id, session_id, ts_ms, type, payload_json)`
* `metrics(session_id, name, value, unit)`

---

## 7. Module Breakdown

* `capture/` – DXGI (Win) / ScreenCaptureKit (Mac) / X11/Wayland (Linux).
* `cv/` – preproc, ONNX runtime wrapper, NMS.
* `track/` – ByteTrack, Kalman utilities.
* `assist/` – delta filter, cue logic, voice coach.
* `recoil/` – pattern loader, integrator, ghost renderer.
* `overlay/` – transparent window, draw arrow/ring, frame pacing.
* `optimizer/` – sens tests, scoring, profile export.
* `drill/` – synthetic target generator, off‑game trainer.
* `ui/` – Electron/React settings, charts, reports.
* `storage/` – config, SQLite, export.

---

## 8. API Contracts

### 8.1 IPC (protobuf excerpt)

```proto
message FrameTargets { repeated Target targets = 1; }
message Target { float x = 1; float y = 2; float conf = 3; bool head = 4; }
message AssistHint { float dx = 1; float dy = 2; bool on_target = 3; }
service Coach {
  rpc PushTargets (FrameTargets) returns (AssistHint);
}
```

### 8.2 REST (coach-svc)

* `GET /v1/config` → current config
* `POST /v1/config` → update config
* `GET /v1/reports/:sessionId` → JSON report

---

## 9. Desktop Overlay Implementation

### 9.1 Windows (DX11 Transparent Overlay)

* Top‑most, click‑through layered window (WS_EX_TRANSPARENT | WS_EX_LAYERED).
* Render loop synchronized to capture (swapchain with independent framerate cap).

### 9.2 macOS (Metal + NSPanel)

* Non‑activating panel above full‑screen apps, uses CAOpenGLLayer/MetalLayer.

### 9.3 Drawing Primitives

* Arrow: line from center to clamped(center+Δ), eased length.
* Ring: stroked circle (green) with fade‑out (`t_ring`).

---

## 10. Sensitivity Optimizer

### 10.1 Metrics

* **RT** (reaction time): median in ms.
* **MSE_micro**: error on tiny tracking task (2–3° target jitter).
* **MSE_flick**: error on discrete angle jumps (20°, 90°).

### 10.2 Optimization

```pseudo
candidates = around(sens_current, ±15%, n=9)
for s in candidates:
  run_drills(s)
  score[s] = w1*MSE_micro + w2*MSE_flick + w3*RT
return argmin(score)
```

### 10.3 Cross‑Game Conversion

* Maintain per‑engine yaw/pitch constants; compute cm/360 and convert.

---

## 11. Recoil Guide

* Fire detection via audio envelope + frame differencing of muzzle flash region.
* Integrate pattern ahead by `lead_ms`; draw ghost path (polyline with alpha).
* User follows ghost; **no mouse events** are emitted.

---

## 12. Calibration & Onboarding

1. Detect DPI from driver (if available) → else user input.
2. Game + FOV + res → compute scaling.
3. Run 30s dot grid drill → estimate baseline jitter.
4. Auto‑set `dead_zone_px`, `on_target_eps_px`, `hold_ms`.

---

## 13. Logging, Telemetry, and Analytics

* Local only by default; opt‑in for cloud sync.
* Metrics: FPS, latency per stage, on‑target rate, arrow active time, hint frequency.
* Export: JSON/CSV, shareable session summaries.

---

## 14. Testing Strategy

* **Unit**: math utils, Kalman, NMS, pattern integrator.
* **Perf**: frame budget continuous profiling; regression thresholds.
* **Vision**: offline datasets; mAP for head/torso classes.
* **Manual**: golden videos to validate cue logic and hint rate limiting.

---

## 15. Security, Privacy, ToS Considerations

* No input injection, no DLL injection, no memory reads of protected processes.
* Overlay draw‑only; do not intercept DirectX device of the game.
* Local processing; anonymize any opt‑in telemetry.

Legal note: End‑user must verify compliance with each game’s policy.

---

## 16. Roadmap

**MVP (Week 1–2)**

* Capture+overlay, tiny model inference, ByteTrack, arrow cue, green ring.
* Basic drill & session logging; simple settings UI.

**Beta (Week 3–4)**

* Sens optimizer, recoil ghost for 2–3 weapons, voice coach.
* Reports & export; profiles per‑game.

**v1.0 (Week 5–6)**

* macOS/Linux ports, performance polish, dataset improvements.

---

## 17. Build & Run

### 17.1 Requirements

* Windows 10/11 or macOS 13+; GPU with DirectML/CUDA/Metal.
* ONNX Runtime, CMake 3.24+, Node 20+ (for UI), Python 3.11 (tools).

### 17.2 Directory Layout

```
repo/
  core/            # C++/Rust realtime pipeline
  ui/              # Electron/React settings
  coach-svc/       # Node/FastAPI config + reports
  models/
  patterns/
  configs/
  tools/
```

### 17.3 Example Commands

```
# Core
cmake -B build -S core && cmake --build build --config Release

# UI
cd ui && npm i && npm run dev

# Coach service
cd coach-svc && npm i && npm run start
```

---

## 18. Glossary

* **Dead‑zone**: radius near crosshair where guidance is suppressed.
* **On‑target ε**: distance threshold to show success cue.
* **Lead time**: how far ahead to draw recoil ghost relative to present.
* **cm/360**: physical distance to rotate 360°.
