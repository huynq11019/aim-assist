#include "pipeline.hpp"

#include <chrono>
#include <iostream>
#include <thread>

int main()
{
    aim::PipelineConfig config{};
    config.model_path = "../models/targets.onnx";
    config.profile_path = "../configs/default_profile.json";
    config.capture_width = 1920;
    config.capture_height = 1080;
    config.target_fps = 60;

    aim::AimAssistPipeline pipeline;
    if (!pipeline.initialize(config))
    {
        std::cerr << "Failed to initialize pipeline\n";
        return 1;
    }

    for (int i = 0; i < 5; ++i)
    {
        pipeline.runOnce();
        std::this_thread::sleep_for(std::chrono::milliseconds(1000 / config.target_fps));
    }

    std::cout << "Aim Assist Coach core stub completed.\n";
    return 0;
}
