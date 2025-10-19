#pragma once

#include <chrono>
#include <cstdint>
#include <memory>
#include <optional>
#include <string>
#include <vector>

namespace aim
{
struct PipelineConfig
{
    std::string model_path;
    std::string profile_path;
    std::uint32_t capture_width{1920};
    std::uint32_t capture_height{1080};
    std::uint32_t target_fps{120};
    float detection_score_threshold{0.35F};
    float detection_iou_threshold{0.45F};
};

struct FrameData
{
    std::chrono::steady_clock::time_point timestamp;
    std::uint32_t width{};
    std::uint32_t height{};
    std::vector<std::uint8_t> pixels; // BGRA8 buffer
};

struct TargetDetection
{
    float x_center{};
    float y_center{};
    float confidence{};
    std::string label;
    std::uint32_t track_id{0};
};

struct GuidanceCue
{
    float delta_x{};
    float delta_y{};
    bool on_target{false};
    float magnitude{};
};

class CaptureManager
{
public:
    ~CaptureManager();
    bool initialize(const PipelineConfig& config);
    std::optional<FrameData> capture();

private:
    PipelineConfig config_;
    struct Impl;
    std::unique_ptr<Impl> impl_;
};

class InferenceEngine
{
public:
    ~InferenceEngine();
    bool initialize(const std::string& model_path);
    std::vector<TargetDetection> detect(const FrameData& frame);
    void setThresholds(float score, float iou);
    bool isReady() const;

private:
    struct Impl;
    std::unique_ptr<Impl> impl_;
};

class Tracker
{
public:
    void reset();
    std::vector<TargetDetection> track(const std::vector<TargetDetection>& detections);
    std::vector<TargetDetection> current() const;

private:
    std::uint32_t next_id_{1};
    struct Track;
    std::vector<Track> tracks_;
    std::vector<TargetDetection> last_output_;
};

class DeltaFilter
{
public:
    void configure(float smoothing_factor);
    void setDeadZone(float radius);
    void setOnTargetEpsilon(float epsilon);
    GuidanceCue filter(const std::vector<TargetDetection>& tracked_targets, std::uint32_t frame_width, std::uint32_t frame_height);

private:
    float smoothing_{0.25F};
    float dead_zone_{0.01F};
    float on_target_epsilon_{0.015F};
    std::optional<GuidanceCue> last_cue_;
};

class OverlayRenderer
{
public:
    ~OverlayRenderer();
    bool initialize(const PipelineConfig& config);
    void render(const GuidanceCue& cue);

private:
    PipelineConfig config_;
    bool initialized_{false};
    struct Impl;
    std::unique_ptr<Impl> impl_;
};

class VoiceCoach
{
public:
    ~VoiceCoach();
    void configure(float min_interval_seconds);
    void maybeSpeak(const GuidanceCue& cue, std::chrono::steady_clock::time_point now);

private:
    float min_interval_{1.0F};
    std::optional<std::chrono::steady_clock::time_point> last_phrase_time_;
    struct Impl;
    std::unique_ptr<Impl> impl_;
};

class AimAssistPipeline
{
public:
    bool initialize(const PipelineConfig& config);
    void runOnce();

private:
    PipelineConfig config_;
    CaptureManager capture_;
    InferenceEngine inference_;
    Tracker tracker_;
    DeltaFilter filter_;
    OverlayRenderer overlay_;
    VoiceCoach voice_;

    bool loadProfileParameters(const std::string& path);
};
} // namespace aim
