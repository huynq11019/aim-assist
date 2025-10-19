#include "pipeline.hpp"

#include <cassert>
#include <iostream>

int main()
{
    aim::Tracker tracker;
    tracker.reset();

    std::vector<aim::TargetDetection> detections;
    detections.push_back(aim::TargetDetection{0.52F, 0.51F, 0.9F, "torso"});
    auto tracked = tracker.track(detections);
    assert(!tracked.empty());
    assert(tracked.front().track_id != 0);

    const auto track_id = tracked.front().track_id;

    std::vector<aim::TargetDetection> next_detections;
    next_detections.push_back(aim::TargetDetection{0.525F, 0.512F, 0.88F, "torso"});
    auto tracked_next = tracker.track(next_detections);
    assert(!tracked_next.empty());
    assert(tracked_next.front().track_id == track_id);

    aim::DeltaFilter filter;
    filter.configure(0.2F);
    filter.setDeadZone(0.01F);
    filter.setOnTargetEpsilon(0.02F);

    const auto cue = filter.filter(tracked_next, 1920, 1080);
    assert(cue.magnitude >= 0.0F);

    std::cout << "Tracker and DeltaFilter tests passed.\n";
    return 0;
}
