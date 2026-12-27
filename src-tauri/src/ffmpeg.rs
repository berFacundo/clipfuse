//! ClipFuse FFmpeg/FFprobe video engine.
//!
//! Phase 1 placeholder module. Phase 2 will implement:
//! - Media inspection via `ffprobe` sidecar (exact durations, dimensions, metadata)
//! - Lightweight thumbnail generation into a temporary cache
//! - Auto GPU encoder detection (`h264_nvenc`, `h264_qsv`, `h264_amf`, fallback `libx264 -preset veryfast`)
//! - Normalization before `xfade` (`scale` + `pad`, `fps=30`, `setsar=1`, `format=yuv420p`)
//! - Audio chaining with `acrossfade`, optional `loudnorm`, and 3s fade-out when trimming
//! - `-filter_complex_script` temp file execution and cleanup
//! - Real-time progress events (`-progress pipe:1`) and clean cancellation
//! - Optional YouTube chapters `.txt` generation
