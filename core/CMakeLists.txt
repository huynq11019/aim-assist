cmake_minimum_required(VERSION 3.24)
project(aim_core LANGUAGES CXX)
enable_testing()

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

option(AIM_ENABLE_ONNXRUNTIME "Enable ONNX Runtime support" ON)
set(ONNXRUNTIME_ROOT "" CACHE PATH "Path to the ONNX Runtime installation directory")

set(AIM_CORE_PLATFORM_LIBS)
if (WIN32)
    list(APPEND AIM_CORE_PLATFORM_LIBS user32 gdi32 ole32 sapi)
endif ()

add_library(aim_core STATIC
    src/pipeline.cpp
)
target_include_directories(aim_core PUBLIC ${CMAKE_CURRENT_SOURCE_DIR}/include)
if (AIM_ENABLE_ONNXRUNTIME)
    find_path(ONNXRUNTIME_INCLUDE_DIR onnxruntime_cxx_api.h
        HINTS
            ${ONNXRUNTIME_ROOT}/include
            $ENV{ONNXRUNTIME_ROOT}/include
    )
    find_library(ONNXRUNTIME_LIBRARY
        NAMES onnxruntime onnxruntime_providers_shared onnxruntime_debug
        HINTS
            ${ONNXRUNTIME_ROOT}/lib
            ${ONNXRUNTIME_ROOT}/lib64
            $ENV{ONNXRUNTIME_ROOT}/lib
            $ENV{ONNXRUNTIME_ROOT}/lib64
    )
    if (NOT ONNXRUNTIME_INCLUDE_DIR OR NOT ONNXRUNTIME_LIBRARY)
        message(FATAL_ERROR "ONNX Runtime not found. Set ONNXRUNTIME_ROOT or disable AIM_ENABLE_ONNXRUNTIME.")
    endif ()
    target_include_directories(aim_core PRIVATE ${ONNXRUNTIME_INCLUDE_DIR})
    target_compile_definitions(aim_core PUBLIC AIM_ENABLE_ONNXRUNTIME)
    list(APPEND AIM_CORE_PLATFORM_LIBS ${ONNXRUNTIME_LIBRARY})
endif ()

target_link_libraries(aim_core PRIVATE ${AIM_CORE_PLATFORM_LIBS})

add_executable(aim_core_app
    src/main.cpp
)
target_link_libraries(aim_core_app PRIVATE aim_core ${AIM_CORE_PLATFORM_LIBS})

add_executable(aim_core_tests
    tests/test_tracker.cpp
)
target_link_libraries(aim_core_tests PRIVATE aim_core ${AIM_CORE_PLATFORM_LIBS})

add_test(NAME aim_core_tracker COMMAND aim_core_tests)
