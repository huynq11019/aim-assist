# Huong dan su dung Aim Assist Coach

Tai lieu nay cung cap cac buoc cai dat va van hanh du an Aim Assist Coach tren may Windows (macOS/Linux se duoc ho tro trong cac phien ban sau).

## 1. Yeu cau he thong

- Windows 10/11 64-bit.
- GPU ho tro DirectX 11. Nen co NVIDIA/AMD voi driver moi.
- Bo ONNX Runtime SDK (CPU hoac GPU). Dat bien `ONNXRUNTIME_ROOT` tro toi thu muc cai dat khi build.
- Visual Studio Build Tools hoac MSVC (neu dung CMake tren Windows).
- Node.js 20+, npm 9+ (cho coach-svc va UI).
- CMake 3.24+ va Ninja (khuyen khich).

## 2. Sao chep va tao thu muc lam viec

```bash
git clone <duong-dan-repo> aim-assist-coach
cd aim-assist-coach
```

## 3. Chuan bi models

1. Dat file ONNX detector tai `models/targets.onnx`. Mo hinh phai nhan dau vao `1x3xHxW` (RGB, [0,1]) va tra ve tensor `1xN x (5 + classes)` kieu YOLO (cx, cy, w, h, objectness, class...).
2. (Tuy chon) Bo sung file `models/tracker_dynamic.onnx`.

Neu mo hinh dung toa do da duoc chuan hoa, pipeline se tu dong scale ra kich thuoc khung hinh.

## 4. Cau hinh ho so (profile)

- Mo file `configs/default_profile.json` de dieu chinh:
  - `deadZonePx`, `onTargetEpsilonPx`, `holdMillis`.
  - `detectionScoreThreshold`, `detectionIouThreshold` (gia tri 0-1 dung cho bo loc ONNX).
- Co the tao them cac ho so khac va quan ly bang UI hoac API coach-svc.

## 5. Build core runtime

```bash
cd core
cmake -B build -S . -G "Ninja" ^
  -DCMAKE_BUILD_TYPE=Release ^
  -DONNXRUNTIME_ROOT="C:/onnxruntime"
cmake --build build
```

Tham so:
- Dat `-DAIM_ENABLE_ONNXRUNTIME=OFF` neu muon build che do stub.

Chay thu:

```bash
./build/aim_core_app.exe
```

Ung dung se bat dau capture man hinh, chay inference va hien chuoi thong bao overlay stub.

## 6. Build va chay coach service

```bash
cd ../coach-svc
npm install
npm run dev
```

Mac dinh service lang nghe `http://localhost:4000`. Du lieu SQLite duoc tao o `coach-svc/data/coach.db`.

Chay kiem thu:

```bash
npm test
```

### API chinh

- `GET /profiles`, `POST /profiles`: CRUD ho so.
- `POST /telemetry`: gui thong so pipeline, drills.
- `GET /reports/session/:id/export.csv`: tai bang thong ke dang CSV.

## 7. Build va chay UI (Electron/React)

```bash
cd ../ui
npm install
npm run dev
```

Lenh nay mo Vite dev server (port 5173) va Electron shell. UI se ket noi Coach Service qua HTTP.

Chay kiem thu unit:

```bash
npm test
```

## 8. Luu do van hanh

1. Chac chan Coach Service dang chay (`npm run dev`).
2. Mo UI (`npm run dev` ben thu muc `ui/`) de theo doi trang thai, quan ly ho so, chay drills.
3. Build va chay core runtime (`aim_core_app`). Bang UI co the theo doi telemetry neu pipeline gui JSON qua Coach Service.

## 9. Tac vu thong dung tren UI

- **Dashboard**: Xem trang thai ket noi pipeline + service.
- **Profiles**: Chon/sua ho so (DPI, dead-zone, nguong detection). Nhan `Save` de ghi vao Coach Service.
- **Calibration**: Thuc hien cac buoc huong dan, bam `Next Step` de chuyen buoc.
- **Drill Configurator**: Chon preset, nhan Launch (muc dich hien tai la mo phong).
- **Telemetry**: Xem thong ke phien gan nhat, tai file CSV.

## 10. Kiem thu nhanh

```bash
# Core
cd core && ctest --test-dir build

# Coach service
cd ../coach-svc && npm test

# UI
cd ../ui && npm test
```

## 11. Xu ly su co

| Van de | Nguyen nhan thuong gap | Cach khac phuc |
| --- | --- | --- |
| `onnxruntime_cxx_api.h` khong tim thay | Thieu bien `ONNXRUNTIME_ROOT` hoac bo SDK | Cai ONNX Runtime, dat bien moi truoc khi chay CMake |
| Core khong co detection | Mo hinh khong dung swap, nguong qua cao | Kiem tra duong dan `models/targets.onnx`, giam `detectionScoreThreshold` |
| UI bao loi ket noi | Coach Service chua chay hoac port khac 4000 | Chay `npm run dev` trong `coach-svc`, dieu chinh bien `COACH_API_BASE` |
| Overlay khong hien | Core chay khong co quyen Htopmost, che do full-screen chan | Thu chay game windowed/borderless, xac nhan `aim_core_app` chay voi quyen user |

## 12. Mo rong

- Bat che do DirectML/CUDA cho ONNX Runtime de giam do tre inference.
- Bo sung truong `profile` qua UI, day pipeline chon ho so theo game/vu khi.
- Hop nhat telemetry voi cloud (neu can) bang viec mo rong Coach Service.

---

Neu can danh cho nguoi dung cuoi, co the dich tai lieu nay ra tieng Viet day du (co dau).
