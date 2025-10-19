# Models

Place ONNX models for head/torso detection and tracking in this directory.

Expected files:

- `targets.onnx` - Primary detection model (tiny YOLO variant, NCHW input).
- `tracker_dynamic.onnx` - Optional re-identification helper.

## Model Requirements

- Input tensor: `1 x 3 x H x W` (RGB, values normalised to `[0,1]`).
- Output tensor: `1 x N x (5 + classes)` following YOLO-style `(cx, cy, w, h, objectness, class...)`.
- Coordinates may be absolute pixels or normalised `[0,1]`; the runtime adapts automatically.

Set `ONNXRUNTIME_ROOT` (or adjust the CMake cache entry) to point at your ONNX Runtime SDK before building the core module.
