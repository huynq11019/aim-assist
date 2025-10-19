#include "pipeline.hpp"

#include <algorithm>
#include <array>
#include <cmath>
#include <fstream>
#include <iostream>
#include <regex>
#include <sstream>
#include <string>

#ifdef AIM_ENABLE_ONNXRUNTIME
#include <onnxruntime_cxx_api.h>
#endif

#ifdef _WIN32
#define NOMINMAX
#include <windows.h>
#include <sapi.h>
#endif

namespace aim
{
#ifdef _WIN32
struct CaptureManager::Impl
{
    HDC screen_dc{nullptr};
    HDC memory_dc{nullptr};
    HBITMAP bitmap{nullptr};
    BITMAPINFO bmi{};
    std::vector<std::uint8_t> buffer;
};
#else
struct CaptureManager::Impl
{
};
#endif

CaptureManager::~CaptureManager()
{
#ifdef _WIN32
    if (impl_)
    {
        if (impl_->bitmap)
        {
            DeleteObject(impl_->bitmap);
        }
        if (impl_->memory_dc && impl_->screen_dc)
        {
            DeleteDC(impl_->memory_dc);
            ReleaseDC(nullptr, impl_->screen_dc);
        }
    }
#endif
}

bool CaptureManager::initialize(const PipelineConfig& config)
{
    config_ = config;
#ifdef _WIN32
    impl_ = std::make_unique<Impl>();
    impl_->screen_dc = GetDC(nullptr);
    impl_->memory_dc = CreateCompatibleDC(impl_->screen_dc);
    impl_->bitmap = CreateCompatibleBitmap(impl_->screen_dc, static_cast<int>(config.capture_width), static_cast<int>(config.capture_height));

    impl_->bmi.bmiHeader.biSize = sizeof(BITMAPINFOHEADER);
    impl_->bmi.bmiHeader.biWidth = static_cast<LONG>(config.capture_width);
    impl_->bmi.bmiHeader.biHeight = -static_cast<LONG>(config.capture_height); // top-down
    impl_->bmi.bmiHeader.biPlanes = 1;
    impl_->bmi.bmiHeader.biBitCount = 32;
    impl_->bmi.bmiHeader.biCompression = BI_RGB;
    impl_->buffer.resize(static_cast<std::size_t>(config.capture_width) * config.capture_height * 4U);
#else
    impl_ = std::make_unique<Impl>();
#endif

    std::cout << "[Capture] Initialized with " << config.capture_width << "x" << config.capture_height << " @ "
              << config.target_fps << " FPS\n";
    return true;
}

std::optional<FrameData> CaptureManager::capture()
{
    if (config_.capture_width == 0 || config_.capture_height == 0)
    {
        return std::nullopt;
    }

    FrameData frame{};
#ifdef _WIN32
    if (!impl_ || !impl_->bitmap)
    {
        std::cerr << "[Capture] Windows capture not ready\n";
        return std::nullopt;
    }

    const HGDIOBJ old = SelectObject(impl_->memory_dc, impl_->bitmap);
    const BOOL bitblt =
        BitBlt(impl_->memory_dc, 0, 0, static_cast<int>(config_.capture_width), static_cast<int>(config_.capture_height), impl_->screen_dc, 0, 0, SRCCOPY);
    SelectObject(impl_->memory_dc, old);
    if (bitblt == 0)
    {
        std::cerr << "[Capture] BitBlt failed\n";
        return std::nullopt;
    }

    if (GetDIBits(impl_->memory_dc,
                  impl_->bitmap,
                  0,
                  config_.capture_height,
                  impl_->buffer.data(),
                  &impl_->bmi,
                  DIB_RGB_COLORS) == 0)
    {
        std::cerr << "[Capture] GetDIBits failed\n";
        return std::nullopt;
    }

    frame.pixels = impl_->buffer;
#else
    frame.pixels.resize(static_cast<std::size_t>(config_.capture_width) * config_.capture_height * 4U);
#endif
    frame.timestamp = std::chrono::steady_clock::now();
    frame.width = config_.capture_width;
    frame.height = config_.capture_height;
    return frame;
}

struct InferenceEngine::Impl
{
#ifdef AIM_ENABLE_ONNXRUNTIME
    Ort::Env env{ORT_LOGGING_LEVEL_WARNING, "AimAssistCoach"};
    Ort::SessionOptions session_options;
    std::unique_ptr<Ort::Session> session;
    Ort::AllocatorWithDefaultOptions allocator;
    std::vector<std::string> input_names_storage;
    std::vector<const char*> input_names;
    std::vector<std::string> output_names_storage;
    std::vector<const char*> output_names;
    std::vector<int64_t> input_shape;
    std::vector<int64_t> output_shape;
    int64_t input_height{0};
    int64_t input_width{0};
    int64_t input_channels{0};
#endif
    float score_threshold{0.35F};
    float iou_threshold{0.45F};
};

InferenceEngine::~InferenceEngine() = default;

namespace
{
#ifdef AIM_ENABLE_ONNXRUNTIME
std::string makeLabelForClass(int class_index)
{
    static const std::vector<std::string> known_labels = {"head", "torso"};
    if (class_index >= 0 && class_index < static_cast<int>(known_labels.size()))
    {
        return known_labels[static_cast<std::size_t>(class_index)];
    }
    std::ostringstream oss;
    oss << "class_" << class_index;
    return oss.str();
}

void preprocessFrameToCHW(const FrameData& frame,
                          int64_t dst_width,
                          int64_t dst_height,
                          int64_t dst_channels,
                          std::vector<float>& output)
{
    output.assign(static_cast<std::size_t>(dst_channels * dst_height * dst_width), 0.0F);
    if (frame.pixels.empty() || dst_channels < 3)
    {
        return;
    }

    const float scale_x = static_cast<float>(frame.width) / static_cast<float>(dst_width);
    const float scale_y = static_cast<float>(frame.height) / static_cast<float>(dst_height);
    const std::size_t plane_size = static_cast<std::size_t>(dst_height * dst_width);

    for (int64_t y = 0; y < dst_height; ++y)
    {
        const int src_y = std::min(static_cast<int>(std::floor(y * scale_y)), static_cast<int>(frame.height) - 1);
        for (int64_t x = 0; x < dst_width; ++x)
        {
            const int src_x = std::min(static_cast<int>(std::floor(x * scale_x)), static_cast<int>(frame.width) - 1);
            const std::size_t src_index = static_cast<std::size_t>(src_y) * frame.width + static_cast<std::size_t>(src_x);
            const std::uint8_t* pixel = &frame.pixels[src_index * 4U];

            const float r = static_cast<float>(pixel[2]) / 255.0F;
            const float g = static_cast<float>(pixel[1]) / 255.0F;
            const float b = static_cast<float>(pixel[0]) / 255.0F;

            const std::size_t dst_index = static_cast<std::size_t>(y) * dst_width + static_cast<std::size_t>(x);
            output[dst_index] = r;
            output[plane_size + dst_index] = g;
            output[plane_size * 2 + dst_index] = b;
        }
    }
}

struct DetectionCandidate
{
    float x1{};
    float y1{};
    float x2{};
    float y2{};
    float score{};
    int class_index{-1};
};

float computeIoU(const DetectionCandidate& a, const DetectionCandidate& b)
{
    const float inter_x1 = std::max(a.x1, b.x1);
    const float inter_y1 = std::max(a.y1, b.y1);
    const float inter_x2 = std::min(a.x2, b.x2);
    const float inter_y2 = std::min(a.y2, b.y2);

    const float inter_w = std::max(0.0F, inter_x2 - inter_x1);
    const float inter_h = std::max(0.0F, inter_y2 - inter_y1);
    const float inter_area = inter_w * inter_h;
    if (inter_area <= 0.0F)
    {
        return 0.0F;
    }

    const float area_a = (a.x2 - a.x1) * (a.y2 - a.y1);
    const float area_b = (b.x2 - b.x1) * (b.y2 - b.y1);
    const float union_area = area_a + area_b - inter_area;
    if (union_area <= 0.0F)
    {
        return 0.0F;
    }
    return inter_area / union_area;
}
#endif
} // namespace

bool InferenceEngine::initialize(const std::string& model_path)
{
    impl_ = std::make_unique<Impl>();
#ifdef AIM_ENABLE_ONNXRUNTIME
    try
    {
        if (!std::ifstream(model_path))
        {
            std::cerr << "[Inference] Model file not found at " << model_path << '\n';
            return false;
        }

        impl_->session_options.SetGraphOptimizationLevel(GraphOptimizationLevel::ORT_ENABLE_ALL);
        impl_->session_options.SetIntraOpNumThreads(1);

        impl_->session = std::make_unique<Ort::Session>(impl_->env, model_path.c_str(), impl_->session_options);

        const std::size_t input_count = impl_->session->GetInputCount();
        impl_->input_names_storage.reserve(input_count);
        impl_->input_names.reserve(input_count);
        for (std::size_t i = 0; i < input_count; ++i)
        {
            auto name_alloc = impl_->session->GetInputNameAllocated(i, impl_->allocator);
            impl_->input_names_storage.emplace_back(name_alloc.get());
            impl_->input_names.push_back(impl_->input_names_storage.back().c_str());

            const Ort::TypeInfo type_info = impl_->session->GetInputTypeInfo(i);
            const auto tensor_info = type_info.GetTensorTypeAndShapeInfo();
            impl_->input_shape = tensor_info.GetShape();
        }

        if (impl_->input_shape.size() == 4)
        {
            impl_->input_channels = impl_->input_shape[1];
            impl_->input_height = impl_->input_shape[2];
            impl_->input_width = impl_->input_shape[3];
        }

        const std::size_t output_count = impl_->session->GetOutputCount();
        impl_->output_names_storage.reserve(output_count);
        impl_->output_names.reserve(output_count);
        for (std::size_t i = 0; i < output_count; ++i)
        {
            auto name_alloc = impl_->session->GetOutputNameAllocated(i, impl_->allocator);
            impl_->output_names_storage.emplace_back(name_alloc.get());
            impl_->output_names.push_back(impl_->output_names_storage.back().c_str());

            const Ort::TypeInfo type_info = impl_->session->GetOutputTypeInfo(i);
            const auto tensor_info = type_info.GetTensorTypeAndShapeInfo();
            impl_->output_shape = tensor_info.GetShape();
        }

        std::cout << "[Inference] ONNX model loaded from " << model_path << '\n';
        return true;
    }
    catch (const Ort::Exception& ex)
    {
        std::cerr << "[Inference] Failed to load model: " << ex.what() << '\n';
        impl_->session.reset();
        return false;
    }
#else
    (void)model_path;
    std::cerr << "[Inference] Built without ONNX Runtime support.\n";
    return false;
#endif
}

void InferenceEngine::setThresholds(float score, float iou)
{
    if (!impl_)
    {
        impl_ = std::make_unique<Impl>();
    }
    impl_->score_threshold = score;
    impl_->iou_threshold = iou;
}

bool InferenceEngine::isReady() const
{
#ifdef AIM_ENABLE_ONNXRUNTIME
    return impl_ && impl_->session != nullptr;
#else
    return false;
#endif
}

std::vector<TargetDetection> InferenceEngine::detect(const FrameData& frame)
{
#ifdef AIM_ENABLE_ONNXRUNTIME
    if (!impl_ || !impl_->session)
    {
        std::cerr << "[Inference] Session not initialized\n";
        return {};
    }
    if (impl_->input_height <= 0 || impl_->input_width <= 0 || impl_->input_channels <= 0)
    {
        std::cerr << "[Inference] Invalid input dimensions\n";
        return {};
    }

    std::vector<float> input_tensor_values;
    preprocessFrameToCHW(frame, impl_->input_width, impl_->input_height, impl_->input_channels, input_tensor_values);

    std::array<int64_t, 4> input_shape{1, impl_->input_channels, impl_->input_height, impl_->input_width};
    Ort::MemoryInfo memory_info = Ort::MemoryInfo::CreateCpu(OrtDeviceAllocator, OrtMemTypeCPU);
    Ort::Value input_tensor = Ort::Value::CreateTensor<float>(memory_info,
                                                              input_tensor_values.data(),
                                                              input_tensor_values.size(),
                                                              input_shape.data(),
                                                              input_shape.size());

    auto output_tensors = impl_->session->Run(Ort::RunOptions{nullptr},
                                              impl_->input_names.data(),
                                              &input_tensor,
                                              1,
                                              impl_->output_names.data(),
                                              impl_->output_names.size());

    if (output_tensors.empty() || !output_tensors.front().IsTensor())
    {
        std::cerr << "[Inference] Unexpected output tensor\n";
        return {};
    }

    const auto& output_tensor = output_tensors.front();
    const auto type_info = output_tensor.GetTensorTypeAndShapeInfo();
    const auto output_shape = type_info.GetShape();
    const float* output_data = output_tensor.GetTensorData<float>();

    if (output_shape.size() != 3)
    {
        std::cerr << "[Inference] Unsupported output shape\n";
        return {};
    }

    const int64_t num_detections = output_shape[1];
    const int64_t attributes = output_shape[2];
    if (attributes < 6)
    {
        std::cerr << "[Inference] Not enough attributes per detection\n";
        return {};
    }

    std::vector<DetectionCandidate> candidates;
    candidates.reserve(static_cast<std::size_t>(num_detections));

    const float scale_x = static_cast<float>(frame.width) / static_cast<float>(impl_->input_width);
    const float scale_y = static_cast<float>(frame.height) / static_cast<float>(impl_->input_height);

    for (int64_t i = 0; i < num_detections; ++i)
    {
        const std::size_t offset = static_cast<std::size_t>(i * attributes);
        const float cx_raw = output_data[offset + 0];
        const float cy_raw = output_data[offset + 1];
        const float w_raw = output_data[offset + 2];
        const float h_raw = output_data[offset + 3];
        const float objectness = output_data[offset + 4];

        float best_class_score = 0.0F;
        int best_class_index = -1;
        for (int64_t c = 5; c < attributes; ++c)
        {
            const float class_score = output_data[offset + static_cast<std::size_t>(c)];
            if (class_score > best_class_score)
            {
                best_class_score = class_score;
                best_class_index = static_cast<int>(c - 5);
            }
        }

        const float final_score = objectness * best_class_score;
        if (final_score < impl_->score_threshold || best_class_index < 0)
        {
            continue;
        }

        const bool values_normalized = std::abs(cx_raw) <= 1.5F && std::abs(cy_raw) <= 1.5F && std::abs(w_raw) <= 1.5F && std::abs(h_raw) <= 1.5F;
        const float cx = values_normalized ? cx_raw * static_cast<float>(impl_->input_width) : cx_raw;
        const float cy = values_normalized ? cy_raw * static_cast<float>(impl_->input_height) : cy_raw;
        const float bw = values_normalized ? w_raw * static_cast<float>(impl_->input_width) : w_raw;
        const float bh = values_normalized ? h_raw * static_cast<float>(impl_->input_height) : h_raw;

        const float frame_cx = cx * scale_x;
        const float frame_cy = cy * scale_y;
        const float frame_bw = bw * scale_x;
        const float frame_bh = bh * scale_y;
        if (frame_bw <= 0.0F || frame_bh <= 0.0F)
        {
            continue;
        }

        DetectionCandidate candidate{};
        candidate.x1 = frame_cx - frame_bw / 2.0F;
        candidate.y1 = frame_cy - frame_bh / 2.0F;
        candidate.x2 = frame_cx + frame_bw / 2.0F;
        candidate.y2 = frame_cy + frame_bh / 2.0F;
        candidate.score = final_score;
        candidate.class_index = best_class_index;

        candidate.x1 = std::max(0.0F, candidate.x1);
        candidate.y1 = std::max(0.0F, candidate.y1);
        candidate.x2 = std::min(static_cast<float>(frame.width), candidate.x2);
        candidate.y2 = std::min(static_cast<float>(frame.height), candidate.y2);

        if (candidate.x2 <= candidate.x1 || candidate.y2 <= candidate.y1)
        {
            continue;
        }
        candidates.push_back(candidate);
    }

    std::sort(candidates.begin(), candidates.end(), [](const DetectionCandidate& lhs, const DetectionCandidate& rhs) {
        return lhs.score > rhs.score;
    });

    std::vector<DetectionCandidate> filtered;
    for (const auto& candidate : candidates)
    {
        bool keep = true;
        for (const auto& selected : filtered)
        {
            if (computeIoU(candidate, selected) > impl_->iou_threshold)
            {
                keep = false;
                break;
            }
        }
        if (keep)
        {
            filtered.push_back(candidate);
        }
    }

    std::vector<TargetDetection> detections;
    detections.reserve(filtered.size());
    for (const auto& candidate : filtered)
    {
        const float center_x = (candidate.x1 + candidate.x2) / 2.0F;
        const float center_y = (candidate.y1 + candidate.y2) / 2.0F;

        TargetDetection detection{};
        detection.x_center = std::clamp(center_x / static_cast<float>(frame.width), 0.0F, 1.0F);
        detection.y_center = std::clamp(center_y / static_cast<float>(frame.height), 0.0F, 1.0F);
        detection.confidence = candidate.score;
        detection.label = makeLabelForClass(candidate.class_index);
        detections.push_back(detection);
    }

    return detections;
#else
    (void)frame;
    return {};
#endif
}

void Tracker::reset()
{
    tracks_.clear();
    last_output_.clear();
    next_id_ = 1;
}

struct Tracker::Track
{
    std::uint32_t id{0};
    TargetDetection detection{};
    std::uint32_t age{0};
};

std::vector<TargetDetection> Tracker::track(const std::vector<TargetDetection>& detections)
{
    static constexpr float iou_threshold = 0.3F;

    struct Assignment
    {
        std::size_t track_index;
        std::size_t detection_index;
        float score;
    };

    auto iou = [](const TargetDetection& a, const TargetDetection& b) -> float {
        const float ax = a.x_center;
        const float ay = a.y_center;
        const float bx = b.x_center;
        const float by = b.y_center;
        const float dist = std::sqrt((ax - bx) * (ax - bx) + (ay - by) * (ay - by));
        return 1.0F / (1.0F + dist);
    };

    std::vector<Assignment> assignments;
    for (std::size_t t = 0; t < tracks_.size(); ++t)
    {
        for (std::size_t d = 0; d < detections.size(); ++d)
        {
            const float score = iou(tracks_[t].detection, detections[d]);
            if (score >= iou_threshold)
            {
                assignments.push_back(Assignment{t, d, score});
            }
        }
    }

    std::sort(assignments.begin(), assignments.end(), [](const Assignment& lhs, const Assignment& rhs) {
        return lhs.score > rhs.score;
    });

    std::vector<bool> detection_used(detections.size(), false);
    std::vector<bool> track_used(tracks_.size(), false);

    for (const Assignment& assign : assignments)
    {
        if (track_used[assign.track_index] || detection_used[assign.detection_index])
        {
            continue;
        }

        tracks_[assign.track_index].detection = detections[assign.detection_index];
        tracks_[assign.track_index].detection.track_id = tracks_[assign.track_index].id;
        tracks_[assign.track_index].age = 0;
        track_used[assign.track_index] = true;
        detection_used[assign.detection_index] = true;
    }

    for (std::size_t d = 0; d < detections.size(); ++d)
    {
        if (detection_used[d])
        {
            continue;
        }

        Track track{};
        track.id = next_id_++;
        track.detection = detections[d];
        track.detection.track_id = track.id;
        tracks_.push_back(track);
    }

    tracks_.erase(std::remove_if(tracks_.begin(), tracks_.end(), [](const Track& track) {
                      return track.age > 30;
                  }),
                  tracks_.end());

    last_output_.clear();
    for (auto& track : tracks_)
    {
        track.age += 1;
        TargetDetection detection = track.detection;
        detection.track_id = track.id;
        last_output_.push_back(detection);
    }

    return last_output_;
}

std::vector<TargetDetection> Tracker::current() const
{
    return last_output_;
}

void DeltaFilter::configure(float smoothing_factor)
{
    smoothing_ = smoothing_factor;
}

void DeltaFilter::setDeadZone(float radius)
{
    dead_zone_ = radius;
}

void DeltaFilter::setOnTargetEpsilon(float epsilon)
{
    on_target_epsilon_ = epsilon;
}

GuidanceCue DeltaFilter::filter(const std::vector<TargetDetection>& tracked_targets,
                                std::uint32_t frame_width,
                                std::uint32_t frame_height)
{
    GuidanceCue cue{};
    if (tracked_targets.empty())
    {
        cue.delta_x = 0.0F;
        cue.delta_y = 0.0F;
        cue.on_target = false;
        last_cue_ = cue;
        return cue;
    }

    const auto& target = tracked_targets.front();
    const float x = target.x_center - 0.5F;
    const float y = target.y_center - 0.5F;

    const float distance = std::sqrt(x * x + y * y);
    if (distance < dead_zone_)
    {
        cue.delta_x = 0.0F;
        cue.delta_y = 0.0F;
        cue.magnitude = 0.0F;
        cue.on_target = distance <= on_target_epsilon_;
        last_cue_ = cue;
        return cue;
    }

    cue.delta_x = x;
    cue.delta_y = y;
    cue.magnitude = distance;
    cue.on_target = distance <= on_target_epsilon_;

    if (last_cue_.has_value())
    {
        cue.delta_x = last_cue_->delta_x * smoothing_ + cue.delta_x * (1.0F - smoothing_);
        cue.delta_y = last_cue_->delta_y * smoothing_ + cue.delta_y * (1.0F - smoothing_);
    }

    last_cue_ = cue;
    return cue;
}

struct OverlayRenderer::Impl
{
#ifdef _WIN32
    HWND window{nullptr};
    HDC memory_dc{nullptr};
    HBITMAP bitmap{nullptr};
    void* bitmap_bits{nullptr};
    std::uint32_t width{};
    std::uint32_t height{};
#endif
};

struct VoiceCoach::Impl
{
#ifdef _WIN32
    ISpVoice* voice{nullptr};
    bool com_initialized{false};
#endif
};

OverlayRenderer::~OverlayRenderer()
{
#ifdef _WIN32
    if (impl_)
    {
        if (impl_->bitmap)
        {
            DeleteObject(impl_->bitmap);
        }
        if (impl_->memory_dc)
        {
            DeleteDC(impl_->memory_dc);
        }
        if (impl_->window)
        {
            DestroyWindow(impl_->window);
        }
    }
#endif
}


#ifdef _WIN32
namespace
{
LRESULT CALLBACK OverlayWndProc(HWND hwnd, UINT msg, WPARAM wparam, LPARAM lparam)
{
    if (msg == WM_DESTROY)
    {
        PostQuitMessage(0);
        return 0;
    }
    return DefWindowProc(hwnd, msg, wparam, lparam);
}
} // namespace
#endif

bool OverlayRenderer::initialize(const PipelineConfig& config)
{
    config_ = config;
    impl_ = std::make_unique<Impl>();
#ifdef _WIN32
    static bool window_class_registered = false;
    if (!window_class_registered)
    {
        WNDCLASSEX wc{};
        wc.cbSize = sizeof(WNDCLASSEX);
        wc.style = CS_HREDRAW | CS_VREDRAW;
        wc.lpfnWndProc = OverlayWndProc;
        wc.hInstance = GetModuleHandle(nullptr);
        wc.hCursor = LoadCursor(nullptr, IDC_ARROW);
        wc.lpszClassName = L"AimAssistOverlay";
        if (!RegisterClassEx(&wc))
        {
            std::cerr << "[Overlay] Failed to register window class\n";
            return false;
        }
        window_class_registered = true;
    }

    impl_->width = config.capture_width;
    impl_->height = config.capture_height;

    impl_->window = CreateWindowExW(WS_EX_LAYERED | WS_EX_TRANSPARENT | WS_EX_TOPMOST | WS_EX_TOOLWINDOW,
                                    L"AimAssistOverlay",
                                    L"Aim Assist Overlay",
                                    WS_POPUP,
                                    0,
                                    0,
                                    static_cast<int>(impl_->width),
                                    static_cast<int>(impl_->height),
                                    nullptr,
                                    nullptr,
                                    GetModuleHandle(nullptr),
                                    nullptr);

    if (!impl_->window)
    {
        std::cerr << "[Overlay] Failed to create window\n";
        return false;
    }

    SetLayeredWindowAttributes(impl_->window, 0, 255, LWA_ALPHA);
    ShowWindow(impl_->window, SW_SHOW);

    impl_->memory_dc = CreateCompatibleDC(nullptr);
    BITMAPINFO bmi{};
    bmi.bmiHeader.biSize = sizeof(BITMAPINFOHEADER);
    bmi.bmiHeader.biWidth = static_cast<LONG>(impl_->width);
    bmi.bmiHeader.biHeight = -static_cast<LONG>(impl_->height);
    bmi.bmiHeader.biPlanes = 1;
    bmi.bmiHeader.biBitCount = 32;
    bmi.bmiHeader.biCompression = BI_RGB;
    impl_->bitmap = CreateDIBSection(nullptr, &bmi, DIB_RGB_COLORS, &impl_->bitmap_bits, nullptr, 0);
    if (!impl_->bitmap)
    {
        std::cerr << "[Overlay] Failed to create DIB\n";
        return false;
    }
#endif
    initialized_ = true;
    std::cout << "[Overlay] Ready for " << config.capture_width << "x" << config.capture_height << '\n';
    return true;
}

void OverlayRenderer::render(const GuidanceCue& cue)
{
    if (!initialized_)
    {
        std::cerr << "[Overlay] Not initialized\n";
        return;
    }
#ifdef _WIN32
    if (!impl_ || !impl_->window || !impl_->bitmap)
    {
        std::cerr << "[Overlay] Windows overlay not ready\n";
        return;
    }

    HDC target_dc = GetDC(impl_->window);
    if (!target_dc)
    {
        std::cerr << "[Overlay] Failed to get target DC\n";
        return;
    }

    HGDIOBJ old_bitmap = SelectObject(impl_->memory_dc, impl_->bitmap);

    if (impl_->bitmap_bits)
    {
        auto* pixels = reinterpret_cast<std::uint32_t*>(impl_->bitmap_bits);
        std::fill_n(pixels, impl_->width * impl_->height, 0);

        const auto setPixel = [&](int x, int y, std::uint8_t r, std::uint8_t g, std::uint8_t b, std::uint8_t a) {
            if (x < 0 || y < 0 || x >= static_cast<int>(impl_->width) || y >= static_cast<int>(impl_->height))
            {
                return;
            }
            const std::size_t index = static_cast<std::size_t>(y) * impl_->width + static_cast<std::size_t>(x);
            const std::uint32_t color = (static_cast<std::uint32_t>(a) << 24) |
                                        (static_cast<std::uint32_t>(r) << 16) |
                                        (static_cast<std::uint32_t>(g) << 8) |
                                        static_cast<std::uint32_t>(b);
            pixels[index] = color;
        };

        auto drawLine = [&](int x0, int y0, int x1, int y1, std::uint8_t r, std::uint8_t g, std::uint8_t b, std::uint8_t a) {
            int dx = std::abs(x1 - x0);
            int sx = x0 < x1 ? 1 : -1;
            int dy = -std::abs(y1 - y0);
            int sy = y0 < y1 ? 1 : -1;
            int err = dx + dy;
            while (true)
            {
                setPixel(x0, y0, r, g, b, a);
                if (x0 == x1 && y0 == y1)
                {
                    break;
                }
                const int e2 = 2 * err;
                if (e2 >= dy)
                {
                    err += dy;
                    x0 += sx;
                }
                if (e2 <= dx)
                {
                    err += dx;
                    y0 += sy;
                }
            }
        };

        const float center_x = static_cast<float>(impl_->width) / 2.0F;
        const float center_y = static_cast<float>(impl_->height) / 2.0F;
        const float arrow_scale = 350.0F;

        const int start_x = static_cast<int>(center_x);
        const int start_y = static_cast<int>(center_y);
        const int end_x = static_cast<int>(center_x + cue.delta_x * arrow_scale);
        const int end_y = static_cast<int>(center_y + cue.delta_y * arrow_scale);

        const std::uint8_t r = cue.on_target ? 64 : 255;
        const std::uint8_t g = cue.on_target ? 255 : 64;
        drawLine(start_x, start_y, end_x, end_y, r, g, 32, 220);

        if (cue.on_target)
        {
            const int radius = 20;
            for (int angle = 0; angle < 360; ++angle)
            {
                const float rad = static_cast<float>(angle) * 3.1415926F / 180.0F;
                const int x = static_cast<int>(center_x + std::cos(rad) * radius);
                const int y = static_cast<int>(center_y + std::sin(rad) * radius);
                setPixel(x, y, 64, 255, 64, 200);
            }
        }
    }

    BLENDFUNCTION blend{};
    blend.BlendOp = AC_SRC_OVER;
    blend.SourceConstantAlpha = 180;
    blend.AlphaFormat = AC_SRC_ALPHA;

    POINT pt_src{0, 0};
    POINT pt_pos{0, 0};
    SIZE size{static_cast<LONG>(impl_->width), static_cast<LONG>(impl_->height)};

    UpdateLayeredWindow(impl_->window, target_dc, &pt_pos, &size, impl_->memory_dc, &pt_src, 0, &blend, ULW_ALPHA);

    SelectObject(impl_->memory_dc, old_bitmap);
    ReleaseDC(impl_->window, target_dc);

    MSG msg;
    while (PeekMessage(&msg, impl_->window, 0, 0, PM_REMOVE))
    {
        TranslateMessage(&msg);
        DispatchMessage(&msg);
    }
#else
    std::cout << "[Overlay] Cue dx=" << cue.delta_x << " dy=" << cue.delta_y << (cue.on_target ? " (on target)" : "")
              << '\n';
#endif
}

void VoiceCoach::configure(float min_interval_seconds)
{
    min_interval_ = min_interval_seconds;
#ifdef _WIN32
    if (!impl_)
    {
        impl_ = std::make_unique<Impl>();
    }

    if (!impl_->voice)
    {
        HRESULT hr = CoInitializeEx(nullptr, COINIT_MULTITHREADED);
        if (SUCCEEDED(hr))
        {
            impl_->com_initialized = true;
        }

        hr = CoCreateInstance(CLSID_SpVoice, nullptr, CLSCTX_ALL, IID_ISpVoice, reinterpret_cast<void**>(&impl_->voice));
        if (FAILED(hr))
        {
            std::cerr << "[Voice] Failed to create SAPI voice, HRESULT=" << std::hex << hr << std::dec << '\n';
            impl_->voice = nullptr;
        }
    }
#endif
}

void VoiceCoach::maybeSpeak(const GuidanceCue& cue, std::chrono::steady_clock::time_point now)
{
    if (!last_phrase_time_.has_value() ||
        std::chrono::duration<float>(now - *last_phrase_time_).count() >= min_interval_)
    {
        if (cue.on_target)
        {
            std::cout << "[Voice] Great alignment!\n";
#ifdef _WIN32
            if (impl_ && impl_->voice)
            {
                impl_->voice->Speak(L"Great alignment", SPF_ASYNC, nullptr);
            }
#endif
        }
        else
        {
            std::cout << "[Voice] Adjust " << (cue.delta_x > 0.0F ? "right" : "left") << ", "
                      << (cue.delta_y > 0.0F ? "down" : "up") << '\n';
#ifdef _WIN32
            if (impl_ && impl_->voice)
            {
                std::wstring phrase = L"Adjust ";
                phrase += cue.delta_x > 0.0F ? L"right" : L"left";
                phrase += L", ";
                phrase += cue.delta_y > 0.0F ? L"down" : L"up";
                impl_->voice->Speak(phrase.c_str(), SPF_ASYNC, nullptr);
            }
#endif
        }
        last_phrase_time_ = now;
    }
}

VoiceCoach::~VoiceCoach()
{
#ifdef _WIN32
    if (impl_)
    {
        if (impl_->voice)
        {
            impl_->voice->Release();
            impl_->voice = nullptr;
        }
        if (impl_->com_initialized)
        {
            CoUninitialize();
        }
    }
#endif
}

bool AimAssistPipeline::initialize(const PipelineConfig& config)
{
    config_ = config;

    if (!loadProfileParameters(config.profile_path))
    {
        std::cout << "[Pipeline] Failed to load profile parameters, using defaults\n";
        filter_.setDeadZone(0.01F);
        filter_.setOnTargetEpsilon(0.02F);
    }

    if (!capture_.initialize(config_))
    {
        return false;
    }

    if (!inference_.initialize(config_.model_path))
    {
        return false;
    }
    inference_.setThresholds(config_.detection_score_threshold, config_.detection_iou_threshold);
    if (!inference_.isReady())
    {
        std::cerr << "[Pipeline] Inference session not ready\n";
        return false;
    }

    tracker_.reset();
    filter_.configure(0.35F);

    if (!overlay_.initialize(config_))
    {
        return false;
    }

    voice_.configure(1.5F);

    std::cout << "[Pipeline] Initialized\n";
    return true;
}

void AimAssistPipeline::runOnce()
{
    const auto frame = capture_.capture();
    if (!frame.has_value())
    {
        std::cerr << "[Pipeline] Capture failed\n";
        return;
    }

    const auto detections = inference_.detect(*frame);
    const auto tracked = tracker_.track(detections);
    const auto cue = filter_.filter(tracked, frame->width, frame->height);

    overlay_.render(cue);
    voice_.maybeSpeak(cue, frame->timestamp);
}

bool AimAssistPipeline::loadProfileParameters(const std::string& path)
{
    std::ifstream file(path);
    if (!file.is_open())
    {
        return false;
    }

    std::string content((std::istreambuf_iterator<char>(file)), std::istreambuf_iterator<char>());

    auto findFloat = [&content](const std::string& key, float& out) -> bool {
        const std::regex pattern("\"" + key + "\"\\s*:\\s*([0-9]+\\.?[0-9]*)");
        std::smatch match;
        if (std::regex_search(content, match, pattern))
        {
            out = std::stof(match[1].str());
            return true;
        }
        return false;
    };

    float dead_zone_px = 0.0F;
    float epsilon_px = 0.0F;
    float score_threshold = config_.detection_score_threshold;
    float iou_threshold = config_.detection_iou_threshold;
    const bool dead_zone_ok = findFloat("deadZonePx", dead_zone_px);
    const bool epsilon_ok = findFloat("onTargetEpsilonPx", epsilon_px);
    findFloat("detectionScoreThreshold", score_threshold);
    findFloat("detectionIouThreshold", iou_threshold);

    if (!dead_zone_ok || !epsilon_ok)
    {
        return false;
    }

    const float width = static_cast<float>(config_.capture_width);
    filter_.setDeadZone(dead_zone_px / width);
    filter_.setOnTargetEpsilon(epsilon_px / width);
    config_.detection_score_threshold = std::clamp(score_threshold, 0.0F, 1.0F);
    config_.detection_iou_threshold = std::clamp(iou_threshold, 0.0F, 1.0F);
    return true;
}
} // namespace aim
