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

# Hướng dẫn sử dụng Aim Assist Coach

Tài liệu này cung cấp các bước cài đặt và vận hành dự án Aim Assist Coach trên Windows. (macOS/Linux sẽ được hỗ trợ trong các phiên bản sau).

## 1. Yêu cầu hệ thống

- Windows 10/11 64-bit.
- GPU hỗ trợ DirectX 11 (khuyến nghị NVIDIA/AMD với driver mới).
- ONNX Runtime SDK (phiên bản CPU hoặc GPU). Thiết lập biến môi trường `ONNXRUNTIME_ROOT` trỏ tới thư mục cài đặt khi build.
- Visual Studio Build Tools hoặc MSVC (nếu dùng CMake trên Windows).
- Node.js 20+ và npm 9+ (dùng cho `coach-svc` và UI).
- CMake 3.24+ và Ninja (khuyến khích).

## 2. Sao chép và tạo thư mục làm việc

Mở terminal và chạy:

```bash
git clone <đường-dẫn-repo> aim-assist-coach
cd aim-assist-coach
```

## 3. Chuẩn bị mô hình (models)

1. Đặt file ONNX detector vào `models/targets.onnx`. Mô hình phải nhận đầu vào `1x3xHxW` (RGB, giá trị trong [0,1]) và trả về tensor theo định dạng YOLO: `1xN x (5 + classes)` (cx, cy, w, h, objectness, class...).
2. (Tùy chọn) Thêm file `models/tracker_dynamic.onnx` nếu cần.

Nếu mô hình đã sử dụng toạ độ chuẩn hoá, pipeline sẽ tự động scale theo kích thước khung hình.

## 4. Cấu hình hồ sơ (profile)

Mở `configs/default_profile.json` để điều chỉnh các tham số:

- `deadZonePx`, `onTargetEpsilonPx`, `holdMillis`.
- `detectionScoreThreshold`, `detectionIouThreshold` (giá trị 0–1, dùng để lọc kết quả từ ONNX).

Bạn có thể tạo thêm hồ sơ và quản lý chúng qua UI hoặc API của `coach-svc`.

## 5. Build core runtime

Trên Windows, từ thư mục gốc:

```bash
cd core
cmake -B build -S . -G "Ninja" ^
  -DCMAKE_BUILD_TYPE=Release ^
  -DONNXRUNTIME_ROOT="C:/onnxruntime"
cmake --build build
```

Tham số:
- Dùng `-DAIM_ENABLE_ONNXRUNTIME=OFF` nếu muốn build chế độ stub (không dùng ONNX Runtime).

Chạy thử:

```bash
./build/aim_core_app.exe
```

Ứng dụng sẽ bắt đầu capture màn hình, chạy inference và hiển thị các thông báo overlay (hoặc stub nếu chưa có mô hình).

## 6. Build và chạy Coach Service

```bash
cd ../coach-svc
npm install
npm run dev
```

Mặc định service lắng nghe ở `http://localhost:4000`. Cơ sở dữ liệu SQLite sẽ được tạo tại `coach-svc/data/coach.db`.

Chạy kiểm thử unit:

```bash
npm test
```

### API chính

- `GET /profiles`, `POST /profiles`: CRUD hồ sơ.
- `POST /telemetry`: gửi telemetry từ pipeline hoặc drills.
- `GET /reports/session/:id/export.csv`: tải báo cáo phiên dưới dạng CSV.

## 7. Build và chạy UI (Electron + React)

```bash
cd ../ui
npm install
npm run dev
```

Lệnh trên sẽ khởi chạy Vite dev server (mặc định port 5173) và shell Electron. UI sẽ kết nối tới Coach Service qua HTTP.

Chạy kiểm thử unit cho UI:

```bash
npm test
```

## 8. Quy trình vận hành nhanh

1. Đảm bảo Coach Service đang chạy (`npm run dev` trong `coach-svc`).
2. Mở UI (`npm run dev` trong `ui/`) để theo dõi trạng thái, quản lý hồ sơ và khởi chạy drills.
3. Build và chạy core runtime (`aim_core_app`). UI có thể theo dõi telemetry nếu pipeline gửi JSON tới Coach Service.

## 9. Tác vụ thường dùng trên UI

- Dashboard: xem trạng thái kết nối giữa pipeline và service.
- Profiles: chọn/sửa hồ sơ (DPI, dead-zone, ngưỡng detection). Nhấn `Save` để lưu vào Coach Service.
- Calibration: thực hiện các bước hiệu chỉnh, nhấn `Next Step` để chuyển bước.
- Drill Configurator: chọn preset và nhấn Launch (hiện tại mô phỏng hành vi).
- Telemetry: xem thống kê phiên gần nhất, tải CSV.

## 10. Kiểm thử nhanh

```bash
# Core
cd core && ctest --test-dir build

# Coach service
cd ../coach-svc && npm test

# UI
cd ../ui && npm test
```

## 11. Xử lý sự cố (FAQ nhanh)

| Vấn đề | Nguyên nhân thường gặp | Cách khắc phục |
| --- | --- | --- |
| `onnxruntime_cxx_api.h` không tìm thấy | Thiếu biến `ONNXRUNTIME_ROOT` hoặc chưa cài ONNX Runtime SDK | Cài ONNX Runtime SDK và thiết lập `ONNXRUNTIME_ROOT` trước khi chạy CMake |
| Core không có detection | Mô hình không đúng định dạng / ngưỡng quá cao | Kiểm tra `models/targets.onnx`, thử giảm `detectionScoreThreshold` |
| UI báo lỗi kết nối | Coach Service chưa chạy hoặc dùng port khác | Chạy `npm run dev` trong `coach-svc`, kiểm tra biến `COACH_API_BASE` nếu cần |
| Overlay không hiện | Core bị thiếu quyền hiển thị overlay / chế độ fullscreen ngăn | Thử chạy game ở chế độ windowed/borderless, đảm bảo `aim_core_app` chạy với quyền người dùng phù hợp |

## 12. Mở rộng và tối ưu

- Kích hoạt backend DirectML/CUDA cho ONNX Runtime để giảm độ trễ inference.
- Thêm trường `profile` trong UI để cho phép pipeline chọn hồ sơ theo game/vũ khí.
- Đồng bộ telemetry lên cloud nếu cần bằng cách mở rộng Coach Service.

---

Nếu cần, có thể dịch toàn bộ tài liệu cho người dùng cuối sang tiếng Việt có dấu đầy đủ hơn.
