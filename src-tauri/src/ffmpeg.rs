//! ClipFuse FFmpeg/FFprobe video engine.
//!
//! Responsibilities:
//! - Resolve bundled `ffmpeg` and `ffprobe` sidecar executables
//! - Inspect video/audio files via `ffprobe` and generate cached JPEG thumbnails
//! - Scan folders for supported video/audio extensions
//! - Auto-detect hardware H.264 encoder (`h264_nvenc`, `h264_qsv`, `h264_amf`, fallback `libx264`)
//! - Build normalized `-filter_complex_script` graphs (scale + pad, 30 fps, setsar=1, yuv420p,
//!   strip original clip audio, `xfade` / `concat`, `acrossfade`, optional `loudnorm`, 3s fade-out)
//! - Execute FFmpeg with real-time progress events (`-progress pipe:1`), clean cancellation,
//!   and guaranteed temp-file cleanup
//! - Generate optional YouTube chapters `.txt` alongside the output video

use std::collections::VecDeque;
use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};
use tauri::Emitter;
use tokio::io::{AsyncBufReadExt, BufReader};
use tokio::process::Command;
use tokio::sync::{oneshot, OnceCell, Semaphore};

#[cfg(target_os = "windows")]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

const AUDIO_XFADE_SECS: f64 = 2.0;
const CUT_FADE_OUT_SECS: f64 = 3.0;
const MAX_LOOP_CLIPS: usize = 150;
const MAX_INSPECT_CONCURRENCY: usize = 4;
const MAX_STDERR_LINES: usize = 50;
const PROGRESS_EMIT_INTERVAL: Duration = Duration::from_millis(150);

const VIDEO_EXTENSIONS: &[&str] = &["mp4", "mov", "mkv", "webm", "avi", "m4v"];
const AUDIO_EXTENSIONS: &[&str] = &["mp3", "wav", "m4a", "aac", "flac", "ogg", "opus"];

static CACHED_ENCODER: OnceCell<VideoEncoder> = OnceCell::const_new();
static TEMP_FILE_COUNTER: AtomicU64 = AtomicU64::new(0);

// ---------------------------------------------------------------------------
// Public IPC Types
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MediaInfo {
    pub path: String,
    pub file_name: String,
    pub duration_secs: f64,
    pub width: Option<u32>,
    pub height: Option<u32>,
    pub thumbnail_path: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InspectError {
    pub path: String,
    pub message: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BatchInspectResult {
    pub items: Vec<MediaInfo>,
    pub errors: Vec<InspectError>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DroppedMediaPaths {
    pub video_paths: Vec<String>,
    pub audio_paths: Vec<String>,
    pub unsupported_count: usize,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum DurationMode {
    LoopVideos,
    CutMusic,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum TransitionType {
    Fade,
    FadeBlack,
    Slide,
    None,
}

impl TransitionType {
    fn xfade_name(self) -> Option<&'static str> {
        match self {
            TransitionType::Fade => Some("fade"),
            TransitionType::FadeBlack => Some("fadeblack"),
            TransitionType::Slide => Some("slideleft"),
            TransitionType::None => None,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum QualityPreset {
    Standard1080p,
    High1080p,
    Fast720p,
}

impl QualityPreset {
    pub fn dimensions(self) -> (u32, u32) {
        match self {
            QualityPreset::Standard1080p | QualityPreset::High1080p => (1920, 1080),
            QualityPreset::Fast720p => (1280, 720),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ClipInput {
    pub path: String,
    pub duration_secs: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AudioInput {
    pub path: String,
    pub name: String,
    pub duration_secs: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportRequest {
    pub videos: Vec<ClipInput>,
    pub audios: Vec<AudioInput>,
    pub output_path: String,
    pub duration_mode: DurationMode,
    pub transition: TransitionType,
    pub transition_duration: f64,
    pub quality: QualityPreset,
    pub normalize_audio: bool,
    pub generate_chapters: bool,
    #[serde(default)]
    pub custom_width: Option<u32>,
    #[serde(default)]
    pub custom_height: Option<u32>,
    #[serde(default)]
    pub fps: Option<u32>,
    #[serde(default)]
    pub encoder_override: Option<String>,
    #[serde(default)]
    pub crf: Option<u8>,
    #[serde(default)]
    pub encoding_preset: Option<String>,
    #[serde(default)]
    pub audio_bitrate_kbps: Option<u32>,
    #[serde(default)]
    pub audio_crossfade_secs: Option<f64>,
}

impl Default for ExportRequest {
    fn default() -> Self {
        Self {
            videos: Vec::new(),
            audios: Vec::new(),
            output_path: String::new(),
            duration_mode: DurationMode::LoopVideos,
            transition: TransitionType::Fade,
            transition_duration: 1.0,
            quality: QualityPreset::Standard1080p,
            normalize_audio: true,
            generate_chapters: true,
            custom_width: None,
            custom_height: None,
            fps: None,
            encoder_override: None,
            crf: None,
            encoding_preset: None,
            audio_bitrate_kbps: None,
            audio_crossfade_secs: None,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportProgressEvent {
    pub percent: f64,
    pub current_secs: f64,
    pub total_secs: f64,
    pub eta_secs: Option<f64>,
    pub stage: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportResult {
    pub output_path: String,
    pub chapters_path: Option<String>,
    pub encoder_used: String,
    pub duration_secs: f64,
    pub cancelled: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum VideoEncoder {
    Nvenc,
    Qsv,
    Amf,
    Libx264,
}

impl VideoEncoder {
    pub fn as_ffmpeg_name(self) -> &'static str {
        match self {
            VideoEncoder::Nvenc => "h264_nvenc",
            VideoEncoder::Qsv => "h264_qsv",
            VideoEncoder::Amf => "h264_amf",
            VideoEncoder::Libx264 => "libx264",
        }
    }

    pub fn quality_args(self, quality: QualityPreset) -> Vec<&'static str> {
        match (self, quality) {
            (VideoEncoder::Nvenc, QualityPreset::Standard1080p) => {
                vec!["-c:v", "h264_nvenc", "-preset", "p4", "-cq", "23", "-b:v", "0"]
            }
            (VideoEncoder::Nvenc, QualityPreset::High1080p) => {
                vec!["-c:v", "h264_nvenc", "-preset", "p5", "-cq", "19", "-b:v", "0"]
            }
            (VideoEncoder::Nvenc, QualityPreset::Fast720p) => {
                vec!["-c:v", "h264_nvenc", "-preset", "p3", "-cq", "25", "-b:v", "0"]
            }

            (VideoEncoder::Qsv, QualityPreset::Standard1080p) => {
                vec!["-c:v", "h264_qsv", "-preset", "medium", "-global_quality", "23"]
            }
            (VideoEncoder::Qsv, QualityPreset::High1080p) => {
                vec!["-c:v", "h264_qsv", "-preset", "slow", "-global_quality", "19"]
            }
            (VideoEncoder::Qsv, QualityPreset::Fast720p) => {
                vec!["-c:v", "h264_qsv", "-preset", "veryfast", "-global_quality", "25"]
            }

            (VideoEncoder::Amf, QualityPreset::Standard1080p) => {
                vec![
                    "-c:v", "h264_amf", "-quality", "balanced", "-rc", "cqp", "-qp_i", "23",
                    "-qp_p", "23",
                ]
            }
            (VideoEncoder::Amf, QualityPreset::High1080p) => {
                vec![
                    "-c:v", "h264_amf", "-quality", "quality", "-rc", "cqp", "-qp_i", "19",
                    "-qp_p", "19",
                ]
            }
            (VideoEncoder::Amf, QualityPreset::Fast720p) => {
                vec![
                    "-c:v", "h264_amf", "-quality", "speed", "-rc", "cqp", "-qp_i", "25",
                    "-qp_p", "25",
                ]
            }

            (VideoEncoder::Libx264, QualityPreset::Standard1080p) => {
                vec!["-c:v", "libx264", "-preset", "veryfast", "-crf", "23"]
            }
            (VideoEncoder::Libx264, QualityPreset::High1080p) => {
                vec!["-c:v", "libx264", "-preset", "fast", "-crf", "19"]
            }
            (VideoEncoder::Libx264, QualityPreset::Fast720p) => {
                vec!["-c:v", "libx264", "-preset", "veryfast", "-crf", "25"]
            }
        }
    }

    pub fn build_args(
        self,
        quality: QualityPreset,
        crf_override: Option<u8>,
        preset_override: Option<&str>,
    ) -> Vec<String> {
        if crf_override.is_none() && preset_override.is_none() {
            return self
                .quality_args(quality)
                .into_iter()
                .map(str::to_string)
                .collect();
        }

        let default_crf: u8 = match quality {
            QualityPreset::Standard1080p => 23,
            QualityPreset::High1080p => 19,
            QualityPreset::Fast720p => 25,
        };
        let crf = crf_override.unwrap_or(default_crf).clamp(14, 35);
        let crf_str = crf.to_string();

        let preset_norm = match preset_override.unwrap_or("veryfast") {
            "ultrafast" | "veryfast" | "fast" | "medium" | "slow" => {
                preset_override.unwrap_or("veryfast")
            }
            _ => "veryfast",
        };

        match self {
            VideoEncoder::Libx264 => vec![
                "-c:v".to_string(),
                "libx264".to_string(),
                "-preset".to_string(),
                preset_norm.to_string(),
                "-crf".to_string(),
                crf_str,
            ],
            VideoEncoder::Nvenc => {
                let nv_preset = match preset_norm {
                    "ultrafast" => "p1",
                    "veryfast" => "p3",
                    "fast" => "p4",
                    "medium" => "p5",
                    "slow" => "p6",
                    _ => "p4",
                };
                vec![
                    "-c:v".to_string(),
                    "h264_nvenc".to_string(),
                    "-preset".to_string(),
                    nv_preset.to_string(),
                    "-cq".to_string(),
                    crf_str,
                    "-b:v".to_string(),
                    "0".to_string(),
                ]
            }
            VideoEncoder::Qsv => {
                let qsv_preset = match preset_norm {
                    "ultrafast" | "veryfast" => "veryfast",
                    "fast" => "faster",
                    "medium" => "medium",
                    "slow" => "slow",
                    _ => "medium",
                };
                vec![
                    "-c:v".to_string(),
                    "h264_qsv".to_string(),
                    "-preset".to_string(),
                    qsv_preset.to_string(),
                    "-global_quality".to_string(),
                    crf_str,
                ]
            }
            VideoEncoder::Amf => {
                let amf_quality = match preset_norm {
                    "ultrafast" | "veryfast" => "speed",
                    "fast" | "medium" => "balanced",
                    "slow" => "quality",
                    _ => "balanced",
                };
                vec![
                    "-c:v".to_string(),
                    "h264_amf".to_string(),
                    "-quality".to_string(),
                    amf_quality.to_string(),
                    "-rc".to_string(),
                    "cqp".to_string(),
                    "-qp_i".to_string(),
                    crf_str.clone(),
                    "-qp_p".to_string(),
                    crf_str,
                ]
            }
        }
    }
}

// ---------------------------------------------------------------------------
// Export Cancellation State & RAII Guards
// ---------------------------------------------------------------------------

#[derive(Default)]
pub struct ExportManager {
    cancel_tx: Mutex<Option<oneshot::Sender<()>>>,
    running: AtomicBool,
}

impl ExportManager {
    pub fn try_begin(&self) -> Result<oneshot::Receiver<()>, String> {
        if self.running.swap(true, Ordering::SeqCst) {
            return Err("Ya hay una exportación en curso.".to_string());
        }
        let (tx, rx) = oneshot::channel();
        if let Ok(mut guard) = self.cancel_tx.lock() {
            *guard = Some(tx);
        }
        Ok(rx)
    }

    pub fn cancel(&self) -> bool {
        if let Ok(mut guard) = self.cancel_tx.lock() {
            if let Some(tx) = guard.take() {
                let _ = tx.send(());
                return true;
            }
        }
        false
    }

    fn finish(&self) {
        if let Ok(mut guard) = self.cancel_tx.lock() {
            *guard = None;
        }
        self.running.store(false, Ordering::SeqCst);
    }
}

struct RunningGuard<'a>(&'a ExportManager);

impl Drop for RunningGuard<'_> {
    fn drop(&mut self) {
        self.0.finish();
    }
}

struct TempFileGuard(PathBuf);

impl Drop for TempFileGuard {
    fn drop(&mut self) {
        let _ = std::fs::remove_file(&self.0);
    }
}

// ---------------------------------------------------------------------------
// Sidecar Resolution & Process Helper
// ---------------------------------------------------------------------------

pub fn resolve_sidecar_path(name: &str) -> Result<PathBuf, String> {
    let exe_name = format!("{name}.exe");
    let suffixed_name = format!("{name}-x86_64-pc-windows-msvc.exe");

    let mut candidates: Vec<PathBuf> = Vec::new();

    if let Ok(current_exe) = std::env::current_exe() {
        if let Some(exe_dir) = current_exe.parent() {
            candidates.push(exe_dir.join(&exe_name));
            candidates.push(exe_dir.join(&suffixed_name));
            if let Some(parent_dir) = exe_dir.parent() {
                // Covers `target/debug/deps/<test>.exe` when running `cargo test`
                candidates.push(parent_dir.join(&exe_name));
                candidates.push(parent_dir.join(&suffixed_name));
            }
        }
    }

    candidates.push(
        PathBuf::from(env!("CARGO_MANIFEST_DIR"))
            .join("binaries")
            .join(&suffixed_name),
    );
    candidates.push(
        PathBuf::from(env!("CARGO_MANIFEST_DIR"))
            .join("binaries")
            .join(&exe_name),
    );

    for candidate in &candidates {
        if candidate.is_file() {
            return Ok(candidate.clone());
        }
    }

    Err(format!(
        "No se encontró el binario '{name}'. Ejecutá `npm run setup:ffmpeg` para instalarlo."
    ))
}

fn new_command(program: &Path) -> Command {
    let mut cmd = Command::new(program);
    cmd.stdin(Stdio::null());
    #[cfg(target_os = "windows")]
    {
        cmd.creation_flags(CREATE_NO_WINDOW);
    }
    cmd
}

// ---------------------------------------------------------------------------
// FFprobe Parsing & Thumbnail Caching
// ---------------------------------------------------------------------------

#[derive(Debug, Deserialize)]
struct FfprobeOutput {
    format: Option<FfprobeFormat>,
    streams: Option<Vec<FfprobeStream>>,
}

#[derive(Debug, Deserialize)]
struct FfprobeFormat {
    duration: Option<String>,
}

#[derive(Debug, Deserialize)]
struct FfprobeStream {
    codec_type: Option<String>,
    width: Option<u32>,
    height: Option<u32>,
}

fn fnv1a_hex(data: &[u8]) -> String {
    let mut hash: u64 = 0xcbf2_9ce4_8422_2325;
    for &byte in data {
        hash ^= u64::from(byte);
        hash = hash.wrapping_mul(0x0100_0000_01b3);
    }
    format!("{hash:016x}")
}

fn thumbnail_cache_path(video_path: &Path) -> Result<PathBuf, String> {
    let cache_dir = std::env::temp_dir().join("clipfuse_thumbs");
    std::fs::create_dir_all(&cache_dir)
        .map_err(|e| format!("No se pudo crear la carpeta de miniaturas: {e}"))?;

    let meta = std::fs::metadata(video_path)
        .map_err(|e| format!("No se pudo leer el archivo '{}': {e}", video_path.display()))?;
    let size = meta.len();
    let modified_nanos = meta
        .modified()
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_nanos())
        .unwrap_or(0);

    let key = format!("{}|{}|{}", video_path.to_string_lossy(), size, modified_nanos);
    Ok(cache_dir.join(format!("{}.jpg", fnv1a_hex(key.as_bytes()))))
}

async fn run_ffprobe_json(path: &str, entries: &str) -> Result<FfprobeOutput, String> {
    let ffprobe = resolve_sidecar_path("ffprobe")?;
    let name = file_name_from_path(Path::new(path));
    let output = new_command(&ffprobe)
        .args(["-v", "error", "-show_entries", entries, "-of", "json", path])
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .output()
        .await
        .map_err(|_| format!("No se pudo abrir el archivo \"{name}\"."))?;

    if !output.status.success() {
        #[cfg(debug_assertions)]
        {
            let stderr = String::from_utf8_lossy(&output.stderr);
            eprintln!("[clipfuse] inspect error for '{path}': {}", stderr.trim());
        }
        return Err(format!(
            "No se pudo abrir \"{name}\". Es posible que el archivo esté dañado o no sea compatible."
        ));
    }

    serde_json::from_slice::<FfprobeOutput>(&output.stdout).map_err(|_| {
        format!(
            "No se pudo leer la información de \"{name}\". Verificá que el archivo no esté dañado."
        )
    })
}

async fn generate_thumbnail(video_path: &Path, duration_secs: f64) -> Result<PathBuf, String> {
    let thumb_path = thumbnail_cache_path(video_path)?;
    if let Ok(meta) = std::fs::metadata(&thumb_path) {
        if meta.len() > 0 {
            return Ok(thumb_path);
        }
    }

    let ffmpeg = resolve_sidecar_path("ffmpeg")?;
    let seek = (duration_secs * 0.2).clamp(0.0, 2.0);
    let video_str = video_path.to_string_lossy().to_string();
    let thumb_str = thumb_path.to_string_lossy().to_string();

    let first_status = new_command(&ffmpeg)
        .args([
            "-hide_banner",
            "-loglevel",
            "error",
            "-ss",
            &format!("{seek:.3}"),
            "-i",
            &video_str,
            "-frames:v",
            "1",
            "-vf",
            "scale=320:-2",
            "-q:v",
            "6",
            "-y",
            &thumb_str,
        ])
        .stdout(Stdio::null())
        .stderr(Stdio::piped())
        .status()
        .await;

    let ok_first = first_status.map(|s| s.success()).unwrap_or(false)
        && std::fs::metadata(&thumb_path)
            .map(|m| m.len() > 0)
            .unwrap_or(false);

    if ok_first {
        return Ok(thumb_path);
    }

    // Retry from start without seeking (handles very short clips or sparse keyframes)
    let retry_output = new_command(&ffmpeg)
        .args([
            "-hide_banner",
            "-loglevel",
            "error",
            "-i",
            &video_str,
            "-frames:v",
            "1",
            "-vf",
            "scale=320:-2",
            "-q:v",
            "6",
            "-y",
            &thumb_str,
        ])
        .stdout(Stdio::null())
        .stderr(Stdio::piped())
        .output()
        .await
        .map_err(|e| format!("No se pudo generar la miniatura: {e}"))?;

    if !retry_output.status.success() {
        let stderr = String::from_utf8_lossy(&retry_output.stderr).trim().to_string();
        return Err(format!("No se pudo generar la miniatura: {stderr}"));
    }

    Ok(thumb_path)
}

fn file_name_from_path(path: &Path) -> String {
    path.file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_else(|| path.to_string_lossy().to_string())
}

pub async fn inspect_video_internal(path: &str) -> Result<MediaInfo, String> {
    let p = Path::new(path);
    let name = file_name_from_path(p);
    if !p.is_file() {
        return Err(format!("No se encontró el video \"{name}\"."));
    }

    let info = run_ffprobe_json(path, "format=duration:stream=width,height,codec_type").await?;
    let video_stream = info
        .streams
        .unwrap_or_default()
        .into_iter()
        .find(|s| s.codec_type.as_deref() == Some("video"))
        .ok_or_else(|| format!("El archivo \"{name}\" no contiene imagen de video."))?;

    let duration_secs = info
        .format
        .and_then(|f| f.duration)
        .and_then(|d| d.parse::<f64>().ok())
        .filter(|d| d.is_finite() && *d > 0.0)
        .ok_or_else(|| {
            format!("No se pudo obtener la duración de \"{name}\". Es posible que esté dañado.")
        })?;

    let thumbnail_path = generate_thumbnail(p, duration_secs)
        .await
        .ok()
        .map(|t| t.to_string_lossy().to_string());

    Ok(MediaInfo {
        path: path.to_string(),
        file_name: name,
        duration_secs,
        width: video_stream.width,
        height: video_stream.height,
        thumbnail_path,
    })
}

pub async fn inspect_audio_internal(path: &str) -> Result<MediaInfo, String> {
    let p = Path::new(path);
    let name = file_name_from_path(p);
    if !p.is_file() {
        return Err(format!("No se encontró la canción \"{name}\"."));
    }

    let info = run_ffprobe_json(path, "format=duration:stream=codec_type").await?;
    let has_audio = info
        .streams
        .unwrap_or_default()
        .iter()
        .any(|s| s.codec_type.as_deref() == Some("audio"));

    if !has_audio {
        return Err(format!("El archivo \"{name}\" no contiene sonido."));
    }

    let duration_secs = info
        .format
        .and_then(|f| f.duration)
        .and_then(|d| d.parse::<f64>().ok())
        .filter(|d| d.is_finite() && *d > 0.0)
        .ok_or_else(|| {
            format!("No se pudo obtener la duración de \"{name}\". Es posible que esté dañada.")
        })?;

    Ok(MediaInfo {
        path: path.to_string(),
        file_name: name,
        duration_secs,
        width: None,
        height: None,
        thumbnail_path: None,
    })
}

// ---------------------------------------------------------------------------
// Auto GPU Encoder Detection
// ---------------------------------------------------------------------------

async fn probe_encoder(ffmpeg: &Path, encoder: VideoEncoder) -> bool {
    let status = new_command(ffmpeg)
        .args([
            "-hide_banner",
            "-loglevel",
            "error",
            "-f",
            "lavfi",
            "-i",
            "color=c=black:s=256x256:d=0.1",
            "-frames:v",
            "1",
            "-c:v",
            encoder.as_ffmpeg_name(),
            "-pix_fmt",
            "yuv420p",
            "-f",
            "null",
            "-",
        ])
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status()
        .await;

    status.map(|s| s.success()).unwrap_or(false)
}

pub async fn detect_video_encoder() -> VideoEncoder {
    *CACHED_ENCODER
        .get_or_init(|| async {
            let Ok(ffmpeg) = resolve_sidecar_path("ffmpeg") else {
                return VideoEncoder::Libx264;
            };

            for candidate in [VideoEncoder::Nvenc, VideoEncoder::Qsv, VideoEncoder::Amf] {
                if probe_encoder(&ffmpeg, candidate).await {
                    return candidate;
                }
            }
            VideoEncoder::Libx264
        })
        .await
}

// ---------------------------------------------------------------------------
// Filter Graph & Chapters Builder (pure, unit-testable)
// ---------------------------------------------------------------------------

#[derive(Debug, Clone)]
pub struct RenderPlan {
    pub video_inputs: Vec<String>,
    pub audio_inputs: Vec<String>,
    pub filter_script: String,
    pub target_duration_secs: f64,
    pub chapter_entries: Vec<(f64, String)>,
}

fn clamp_xfade(requested: f64, transition: TransitionType, prev_dur: f64, next_dur: f64) -> f64 {
    if transition == TransitionType::None {
        return 0.0;
    }
    let d = requested
        .clamp(0.0, 5.0)
        .min(prev_dur * 0.45)
        .min(next_dur * 0.45);
    if d < 0.1 {
        0.0
    } else {
        d
    }
}

pub async fn resolve_requested_encoder(
    ffmpeg: &Path,
    encoder_override: Option<&str>,
) -> VideoEncoder {
    match encoder_override.map(str::trim) {
        None | Some("") | Some("auto") => detect_video_encoder().await,
        Some("libx264") => VideoEncoder::Libx264,
        Some("h264_nvenc") => {
            if probe_encoder(ffmpeg, VideoEncoder::Nvenc).await {
                VideoEncoder::Nvenc
            } else {
                VideoEncoder::Libx264
            }
        }
        Some("h264_qsv") => {
            if probe_encoder(ffmpeg, VideoEncoder::Qsv).await {
                VideoEncoder::Qsv
            } else {
                VideoEncoder::Libx264
            }
        }
        Some("h264_amf") => {
            if probe_encoder(ffmpeg, VideoEncoder::Amf).await {
                VideoEncoder::Amf
            } else {
                VideoEncoder::Libx264
            }
        }
        Some(_) => detect_video_encoder().await,
    }
}

fn clamp_audio_xfade_with(base_secs: f64, prev_dur: f64, next_dur: f64) -> f64 {
    let base = base_secs.clamp(0.0, 6.0);
    if base < 0.1 {
        return 0.0;
    }
    let d = base.min(prev_dur * 0.4).min(next_dur * 0.4);
    if d < 0.1 {
        0.0
    } else {
        d
    }
}

fn resolve_target_dimensions(req: &ExportRequest) -> (u32, u32) {
    if let (Some(w), Some(h)) = (req.custom_width, req.custom_height) {
        let safe_w = (w.clamp(256, 7680)) & !1;
        let safe_h = (h.clamp(256, 7680)) & !1;
        (safe_w.max(256), safe_h.max(256))
    } else {
        req.quality.dimensions()
    }
}

fn clean_track_title(name: &str, index: usize) -> String {
    let trimmed = name.trim();
    let without_ext = Path::new(trimmed)
        .file_stem()
        .and_then(|s| s.to_str())
        .map(|s| s.trim())
        .filter(|s| !s.is_empty());

    match without_ext {
        Some(stem) => stem.to_string(),
        None if !trimmed.is_empty() => trimmed.to_string(),
        None => format!("Pista {}", index + 1),
    }
}

pub fn build_render_plan(req: &ExportRequest) -> Result<RenderPlan, String> {
    if req.videos.is_empty() {
        return Err("Agregá al menos un video para exportar.".to_string());
    }
    if req.audios.is_empty() {
        return Err("Agregá al menos una canción para exportar.".to_string());
    }
    for v in &req.videos {
        if !v.duration_secs.is_finite() || v.duration_secs <= 0.0 {
            return Err(format!("Duración inválida para el video: {}", v.path));
        }
    }
    for a in &req.audios {
        if !a.duration_secs.is_finite() || a.duration_secs <= 0.0 {
            return Err(format!("Duración inválida para el audio: {}", a.path));
        }
    }

    // 1. Audio timeline & chapter start timestamps
    let base_audio_xfade = req
        .audio_crossfade_secs
        .filter(|v| v.is_finite())
        .unwrap_or(AUDIO_XFADE_SECS)
        .clamp(0.0, 6.0);
    let mut chapter_entries: Vec<(f64, String)> = Vec::with_capacity(req.audios.len());
    let mut audio_xfades: Vec<f64> = Vec::with_capacity(req.audios.len().saturating_sub(1));
    let mut total_audio_dur = req.audios[0].duration_secs;
    chapter_entries.push((0.0, clean_track_title(&req.audios[0].name, 0)));

    for j in 1..req.audios.len() {
        let cf = clamp_audio_xfade_with(
            base_audio_xfade,
            req.audios[j - 1].duration_secs,
            req.audios[j].duration_secs,
        );
        audio_xfades.push(cf);
        let start = if cf >= 0.1 {
            (total_audio_dur - cf).max(0.0)
        } else {
            total_audio_dur
        };
        chapter_entries.push((start, clean_track_title(&req.audios[j].name, j)));
        total_audio_dur = start + req.audios[j].duration_secs;
    }

    // 2. Video sequence selection (single pass vs loop to cover music)
    let mut selected_videos: Vec<ClipInput> = Vec::new();
    let mut video_total_dur: f64;

    match req.duration_mode {
        DurationMode::CutMusic => {
            selected_videos.extend(req.videos.iter().cloned());
            video_total_dur = selected_videos[0].duration_secs;
            for i in 1..selected_videos.len() {
                let d = clamp_xfade(
                    req.transition_duration,
                    req.transition,
                    selected_videos[i - 1].duration_secs,
                    selected_videos[i].duration_secs,
                );
                video_total_dur = (video_total_dur - d).max(0.0) + selected_videos[i].duration_secs;
            }
        }
        DurationMode::LoopVideos => {
            let mut idx = 0usize;
            video_total_dur = 0.0;
            while selected_videos.is_empty()
                || (video_total_dur + 0.05 < total_audio_dur && selected_videos.len() < MAX_LOOP_CLIPS)
            {
                let clip = req.videos[idx % req.videos.len()].clone();
                if let Some(prev) = selected_videos.last() {
                    let d = clamp_xfade(
                        req.transition_duration,
                        req.transition,
                        prev.duration_secs,
                        clip.duration_secs,
                    );
                    video_total_dur = (video_total_dur - d).max(0.0) + clip.duration_secs;
                } else {
                    video_total_dur = clip.duration_secs;
                }
                selected_videos.push(clip);
                idx += 1;
            }
        }
    }

    let target_duration_secs = match req.duration_mode {
        DurationMode::LoopVideos => total_audio_dur,
        DurationMode::CutMusic => video_total_dur,
    };

    // 3. Build FFmpeg filter_complex statements
    let (width, height) = resolve_target_dimensions(req);
    let target_fps = req.fps.unwrap_or(30).clamp(15, 120);
    let mut statements: Vec<String> = Vec::new();

    // Normalize every video clip before xfade/concat (original clip audio is ignored)
    let k = selected_videos.len();
    for i in 0..k {
        statements.push(format!(
            "[{i}:v]scale={width}:{height}:force_original_aspect_ratio=decrease,pad={width}:{height}:(ow-iw)/2:(oh-ih)/2:color=black,fps={target_fps},settb=AVTB,setsar=1,format=yuv420p,setpts=PTS-STARTPTS[v{i}]"
        ));
    }

    // Chain video clips
    let v_chain = if k == 1 {
        "v0".to_string()
    } else if req.transition == TransitionType::None {
        let mut concat_inputs = String::new();
        for i in 0..k {
            concat_inputs.push_str(&format!("[v{i}]"));
        }
        statements.push(format!("{concat_inputs}concat=n={k}:v=1:a=0[vchain]"));
        "vchain".to_string()
    } else {
        let xfade_name = req.transition.xfade_name().unwrap_or("fade");
        let mut prev_label = "v0".to_string();
        let mut running_dur = selected_videos[0].duration_secs;

        for i in 1..k {
            let d = clamp_xfade(
                req.transition_duration,
                req.transition,
                selected_videos[i - 1].duration_secs,
                selected_videos[i].duration_secs,
            );
            let out_label = format!("vx{i}");
            if d >= 0.1 {
                let offset = (running_dur - d).max(0.0);
                statements.push(format!(
                    "[{prev_label}][v{i}]xfade=transition={xfade_name}:duration={d:.3}:offset={offset:.3}[{out_label}]"
                ));
                running_dur = offset + selected_videos[i].duration_secs;
            } else {
                statements.push(format!(
                    "[{prev_label}][v{i}]concat=n=2:v=1:a=0[{out_label}]"
                ));
                running_dur += selected_videos[i].duration_secs;
            }
            prev_label = out_label;
        }
        prev_label
    };

    // Final video duration trim (when looping overshoots audio duration)
    if req.duration_mode == DurationMode::LoopVideos
        && video_total_dur > target_duration_secs + 0.05
    {
        statements.push(format!(
            "[{v_chain}]trim=duration={target_duration_secs:.3},setpts=PTS-STARTPTS[vout]"
        ));
    } else {
        statements.push(format!("[{v_chain}]null[vout]"));
    }

    // Normalize audio tracks (48kHz stereo + optional loudnorm)
    let m = req.audios.len();
    for j in 0..m {
        let input_idx = k + j;
        if req.normalize_audio {
            statements.push(format!(
                "[{input_idx}:a]aformat=sample_rates=48000:channel_layouts=stereo,asetpts=PTS-STARTPTS,loudnorm=I=-14:TP=-1.5:LRA=11[a{j}]"
            ));
        } else {
            statements.push(format!(
                "[{input_idx}:a]aformat=sample_rates=48000:channel_layouts=stereo,asetpts=PTS-STARTPTS[a{j}]"
            ));
        }
    }

    // Chain audio tracks with acrossfade (2s)
    let a_chain = if m == 1 {
        "a0".to_string()
    } else {
        let mut prev_label = "a0".to_string();
        for j in 1..m {
            let cf = audio_xfades[j - 1];
            let out_label = format!("ax{j}");
            if cf >= 0.1 {
                statements.push(format!(
                    "[{prev_label}][a{j}]acrossfade=d={cf:.3}:c1=tri:c2=tri[{out_label}]"
                ));
            } else {
                statements.push(format!(
                    "[{prev_label}][a{j}]concat=n=2:v=0:a=1[{out_label}]"
                ));
            }
            prev_label = out_label;
        }
        prev_label
    };

    // Trim music & add 3s fade-out when cutting music at video end
    if req.duration_mode == DurationMode::CutMusic && total_audio_dur > video_total_dur + 0.05 {
        let fade_dur = CUT_FADE_OUT_SECS.min(video_total_dur * 0.5);
        let fade_start = (video_total_dur - fade_dur).max(0.0);
        statements.push(format!(
            "[{a_chain}]atrim=duration={video_total_dur:.3},asetpts=PTS-STARTPTS,afade=t=out:st={fade_start:.3}:d={fade_dur:.3}[aout]"
        ));
    } else {
        statements.push(format!("[{a_chain}]anull[aout]"));
    }

    Ok(RenderPlan {
        video_inputs: selected_videos.into_iter().map(|c| c.path).collect(),
        audio_inputs: req.audios.iter().map(|a| a.path.clone()).collect(),
        filter_script: statements.join(";\n"),
        target_duration_secs,
        chapter_entries,
    })
}

// ---------------------------------------------------------------------------
// YouTube Chapters Generator
// ---------------------------------------------------------------------------

pub fn format_chapter_timestamp(secs: f64, use_hours: bool) -> String {
    let total_secs = secs.max(0.0).floor() as u64;
    let hours = total_secs / 3600;
    let minutes = (total_secs % 3600) / 60;
    let seconds = total_secs % 60;

    if use_hours {
        format!("{hours:02}:{minutes:02}:{seconds:02}")
    } else {
        format!("{minutes:02}:{seconds:02}")
    }
}

pub fn build_chapters_text(entries: &[(f64, String)], target_duration_secs: f64) -> String {
    let use_hours = target_duration_secs >= 3600.0;
    let mut lines: Vec<String> = Vec::new();

    for (idx, (start_secs, title)) in entries.iter().enumerate() {
        if idx > 0 && *start_secs >= target_duration_secs - 0.5 {
            break;
        }
        let ts = if idx == 0 {
            format_chapter_timestamp(0.0, use_hours)
        } else {
            format_chapter_timestamp(*start_secs, use_hours)
        };
        let label = clean_track_title(title, idx);
        lines.push(format!("{ts} {label}"));
    }

    lines.join("\r\n")
}

fn write_chapters_file(output_path: &Path, entries: &[(f64, String)], target_duration_secs: f64) -> Result<PathBuf, String> {
    let chapters_path = output_path.with_extension("txt");
    let content = build_chapters_text(entries, target_duration_secs);
    std::fs::write(&chapters_path, content)
        .map_err(|e| format!("No se pudo guardar el archivo de capítulos: {e}"))?;
    Ok(chapters_path)
}

// ---------------------------------------------------------------------------
// FFmpeg Progress Parsing
// ---------------------------------------------------------------------------

pub fn parse_progress_time_secs(key: &str, val: &str) -> Option<f64> {
    let trimmed = val.trim();
    match key.trim() {
        "out_time_us" | "out_time_ms" => {
            if trimmed.eq_ignore_ascii_case("N/A") {
                return None;
            }
            let micros = trimmed.parse::<f64>().ok()?;
            if micros < 0.0 || !micros.is_finite() {
                return None;
            }
            Some(micros / 1_000_000.0)
        }
        "out_time" => {
            if trimmed.eq_ignore_ascii_case("N/A") {
                return None;
            }
            let mut parts = trimmed.split(':');
            let h = parts.next()?.parse::<f64>().ok()?;
            let m = parts.next()?.parse::<f64>().ok()?;
            let s = parts.next()?.parse::<f64>().ok()?;
            let total = h * 3600.0 + m * 60.0 + s;
            if total >= 0.0 && total.is_finite() {
                Some(total)
            } else {
                None
            }
        }
        _ => None,
    }
}

pub fn parse_speed_multiplier(val: &str) -> Option<f64> {
    let cleaned = val.trim().trim_end_matches('x').trim();
    if cleaned.is_empty() || cleaned.eq_ignore_ascii_case("N/A") {
        return None;
    }
    let speed = cleaned.parse::<f64>().ok()?;
    if speed > 0.0 && speed.is_finite() {
        Some(speed)
    } else {
        None
    }
}

fn unique_filter_script_path() -> PathBuf {
    let seq = TEMP_FILE_COUNTER.fetch_add(1, Ordering::Relaxed);
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    let pid = std::process::id();
    std::env::temp_dir().join(format!("clipfuse_filter_{pid}_{nanos}_{seq}.txt"))
}

// ---------------------------------------------------------------------------
// Core Export Runner (decoupled from Tauri AppHandle for testability)
// ---------------------------------------------------------------------------

pub async fn run_export_with_progress<F>(
    req: ExportRequest,
    mut cancel_rx: oneshot::Receiver<()>,
    mut on_progress: F,
) -> Result<ExportResult, String>
where
    F: FnMut(ExportProgressEvent),
{
    let plan = build_render_plan(&req)?;
    let ffmpeg = resolve_sidecar_path("ffmpeg")?;

    let output_path = PathBuf::from(&req.output_path);
    if let Some(parent) = output_path.parent() {
        if !parent.as_os_str().is_empty() && !parent.exists() {
            std::fs::create_dir_all(parent)
                .map_err(|e| format!("No se pudo crear la carpeta de destino: {e}"))?;
        }
    }

    let script_path = unique_filter_script_path();
    std::fs::write(&script_path, &plan.filter_script)
        .map_err(|e| format!("No se pudo crear el archivo temporal de proceso: {e}"))?;
    let _script_guard = TempFileGuard(script_path.clone());

    on_progress(ExportProgressEvent {
        percent: 0.0,
        current_secs: 0.0,
        total_secs: plan.target_duration_secs,
        eta_secs: None,
        stage: "preparing".to_string(),
    });

    let encoder = resolve_requested_encoder(&ffmpeg, req.encoder_override.as_deref()).await;
    let audio_bitrate = format!("{}k", req.audio_bitrate_kbps.unwrap_or(192).clamp(64, 320));

    let mut cmd = new_command(&ffmpeg);
    cmd.args(["-hide_banner", "-y", "-nostdin"]);

    for video_path in &plan.video_inputs {
        cmd.args(["-i", video_path]);
    }
    for audio_path in &plan.audio_inputs {
        cmd.args(["-i", audio_path]);
    }

    cmd.args([
        "-/filter_complex",
        &script_path.to_string_lossy(),
        "-map",
        "[vout]",
        "-map",
        "[aout]",
    ]);
    cmd.args(encoder.build_args(req.quality, req.crf, req.encoding_preset.as_deref()));
    cmd.args([
        "-c:a",
        "aac",
        "-b:a",
        &audio_bitrate,
        "-ar",
        "48000",
        "-ac",
        "2",
        "-movflags",
        "+faststart",
        "-progress",
        "pipe:1",
        "-nostats",
        &req.output_path,
    ]);
    cmd.stdout(Stdio::piped()).stderr(Stdio::piped());

    let mut child = cmd
        .spawn()
        .map_err(|e| format!("No se pudo iniciar la exportación: {e}"))?;

    let stdout = child
        .stdout
        .take()
        .ok_or_else(|| "No se pudo leer el progreso de la exportación.".to_string())?;
    let stderr = child.stderr.take();

    let stderr_tail = Arc::new(Mutex::new(VecDeque::<String>::with_capacity(MAX_STDERR_LINES)));
    let stderr_task = stderr.map(|err_pipe| {
        let tail = Arc::clone(&stderr_tail);
        tokio::spawn(async move {
            let mut lines = BufReader::new(err_pipe).lines();
            while let Ok(Some(line)) = lines.next_line().await {
                let trimmed = line.trim();
                if trimmed.is_empty() {
                    continue;
                }
                if let Ok(mut buf) = tail.lock() {
                    if buf.len() >= MAX_STDERR_LINES {
                        buf.pop_front();
                    }
                    buf.push_back(trimmed.to_string());
                }
            }
        })
    });

    let mut stdout_lines = BufReader::new(stdout).lines();
    let mut current_secs = 0.0_f64;
    let mut current_speed: Option<f64> = None;
    let started_at = Instant::now();
    let mut last_emit = Instant::now() - PROGRESS_EMIT_INTERVAL;
    let mut cancelled = false;

    loop {
        tokio::select! {
            biased;
            _ = &mut cancel_rx => {
                cancelled = true;
                let _ = child.kill().await;
                let _ = child.wait().await;
                break;
            }
            line_res = stdout_lines.next_line() => {
                match line_res {
                    Ok(Some(line)) => {
                        if let Some((key, val)) = line.split_once('=') {
                            if let Some(secs) = parse_progress_time_secs(key, val) {
                                current_secs = secs.max(current_secs);
                            } else if key.trim() == "speed" {
                                current_speed = parse_speed_multiplier(val);
                            } else if key.trim() == "progress" {
                                let is_end = val.trim() == "end";
                                if is_end || last_emit.elapsed() >= PROGRESS_EMIT_INTERVAL {
                                    let ratio = if plan.target_duration_secs > 0.0 {
                                        (current_secs / plan.target_duration_secs).clamp(0.0, 1.0)
                                    } else {
                                        0.0
                                    };
                                    let percent = (ratio * 100.0).min(99.5);
                                    let remaining = (plan.target_duration_secs - current_secs).max(0.0);
                                    let eta_secs = if let Some(speed) = current_speed {
                                        Some(remaining / speed)
                                    } else {
                                        let elapsed = started_at.elapsed().as_secs_f64();
                                        if current_secs > 0.5 && elapsed > 0.2 {
                                            Some(remaining * (elapsed / current_secs))
                                        } else {
                                            None
                                        }
                                    };

                                    on_progress(ExportProgressEvent {
                                        percent,
                                        current_secs: current_secs.min(plan.target_duration_secs),
                                        total_secs: plan.target_duration_secs,
                                        eta_secs,
                                        stage: "encoding".to_string(),
                                    });
                                    last_emit = Instant::now();
                                }
                            }
                        }
                    }
                    Ok(None) | Err(_) => break,
                }
            }
        }
    }

    if let Some(task) = stderr_task {
        let _ = task.await;
    }

    if cancelled {
        let _ = std::fs::remove_file(&output_path);
        on_progress(ExportProgressEvent {
            percent: 0.0,
            current_secs,
            total_secs: plan.target_duration_secs,
            eta_secs: None,
            stage: "cancelled".to_string(),
        });
        return Ok(ExportResult {
            output_path: req.output_path,
            chapters_path: None,
            encoder_used: encoder.as_ffmpeg_name().to_string(),
            duration_secs: plan.target_duration_secs,
            cancelled: true,
        });
    }

    let status = child
        .wait()
        .await
        .map_err(|e| format!("No se pudo finalizar el proceso de exportación: {e}"))?;

    if !status.success() {
        let _ = std::fs::remove_file(&output_path);
        #[cfg(debug_assertions)]
        {
            let tail_text = stderr_tail
                .lock()
                .map(|buf| buf.iter().rev().take(8).cloned().collect::<Vec<_>>())
                .unwrap_or_default()
                .into_iter()
                .rev()
                .collect::<Vec<_>>()
                .join("\n");
            if !tail_text.is_empty() {
                eprintln!("[clipfuse] export error:\n{tail_text}");
            }
        }
        #[cfg(not(debug_assertions))]
        let _ = &stderr_tail;

        on_progress(ExportProgressEvent {
            percent: 0.0,
            current_secs,
            total_secs: plan.target_duration_secs,
            eta_secs: None,
            stage: "error".to_string(),
        });

        return Err(
            "No se pudo terminar de crear el video. Verificá que los archivos sigan disponibles y que haya espacio libre en el disco."
                .to_string(),
        );
    }

    let chapters_path = if req.generate_chapters {
        let ch_path = write_chapters_file(&output_path, &plan.chapter_entries, plan.target_duration_secs)?;
        Some(ch_path.to_string_lossy().to_string())
    } else {
        None
    };

    on_progress(ExportProgressEvent {
        percent: 100.0,
        current_secs: plan.target_duration_secs,
        total_secs: plan.target_duration_secs,
        eta_secs: Some(0.0),
        stage: "done".to_string(),
    });

    Ok(ExportResult {
        output_path: req.output_path,
        chapters_path,
        encoder_used: encoder.as_ffmpeg_name().to_string(),
        duration_secs: plan.target_duration_secs,
        cancelled: false,
    })
}

// ---------------------------------------------------------------------------
// Tauri Commands
// ---------------------------------------------------------------------------

fn has_extension(path: &Path, allowed: &[&str]) -> bool {
    path.extension()
        .and_then(|e| e.to_str())
        .map(|e| allowed.contains(&e.to_ascii_lowercase().as_str()))
        .unwrap_or(false)
}

fn sorted_files_in_dir(folder_path: &Path) -> Result<Vec<PathBuf>, String> {
    let entries = std::fs::read_dir(folder_path)
        .map_err(|_| "No se pudo abrir la carpeta seleccionada.".to_string())?;

    let mut files: Vec<PathBuf> = entries
        .flatten()
        .map(|e| e.path())
        .filter(|p| p.is_file())
        .collect();

    files.sort_by(|a, b| {
        let an = a
            .file_name()
            .map(|n| n.to_string_lossy().to_lowercase())
            .unwrap_or_default();
        let bn = b
            .file_name()
            .map(|n| n.to_string_lossy().to_lowercase())
            .unwrap_or_default();
        an.cmp(&bn)
    });
    Ok(files)
}

fn push_unique(target: &mut Vec<String>, seen: &mut std::collections::HashSet<String>, value: String) {
    let key = value.to_lowercase();
    if seen.insert(key) {
        target.push(value);
    }
}

pub fn resolve_dropped_paths_internal(
    paths: Vec<String>,
    preferred_kind: Option<String>,
) -> Result<DroppedMediaPaths, String> {
    let mut video_paths = Vec::new();
    let mut audio_paths = Vec::new();
    let mut seen_videos = std::collections::HashSet::new();
    let mut seen_audios = std::collections::HashSet::new();
    let mut unsupported_count = 0usize;

    for raw in paths {
        let path = PathBuf::from(&raw);
        if path.is_dir() {
            if let Ok(files) = sorted_files_in_dir(&path) {
                for file in files {
                    let is_vid = has_extension(&file, VIDEO_EXTENSIONS);
                    let is_aud = has_extension(&file, AUDIO_EXTENSIONS);
                    match preferred_kind.as_deref() {
                        Some("video") => {
                            if is_vid {
                                push_unique(
                                    &mut video_paths,
                                    &mut seen_videos,
                                    file.to_string_lossy().to_string(),
                                );
                            }
                        }
                        Some("audio") => {
                            if is_aud {
                                push_unique(
                                    &mut audio_paths,
                                    &mut seen_audios,
                                    file.to_string_lossy().to_string(),
                                );
                            }
                        }
                        _ => {
                            if is_vid {
                                push_unique(
                                    &mut video_paths,
                                    &mut seen_videos,
                                    file.to_string_lossy().to_string(),
                                );
                            } else if is_aud {
                                push_unique(
                                    &mut audio_paths,
                                    &mut seen_audios,
                                    file.to_string_lossy().to_string(),
                                );
                            }
                        }
                    }
                }
            } else {
                unsupported_count += 1;
            }
        } else if path.is_file() {
            if has_extension(&path, VIDEO_EXTENSIONS) {
                push_unique(&mut video_paths, &mut seen_videos, raw);
            } else if has_extension(&path, AUDIO_EXTENSIONS) {
                push_unique(&mut audio_paths, &mut seen_audios, raw);
            } else {
                unsupported_count += 1;
            }
        } else {
            unsupported_count += 1;
        }
    }

    Ok(DroppedMediaPaths {
        video_paths,
        audio_paths,
        unsupported_count,
    })
}

async fn inspect_videos_batch(paths: Vec<String>) -> BatchInspectResult {
    let sem = Arc::new(Semaphore::new(MAX_INSPECT_CONCURRENCY));
    let mut handles = Vec::with_capacity(paths.len());

    for path in paths {
        let sem_clone = Arc::clone(&sem);
        handles.push((
            path.clone(),
            tokio::spawn(async move {
                let _permit = sem_clone
                    .acquire_owned()
                    .await
                    .map_err(|_| "Proceso interrumpido.".to_string())?;
                inspect_video_internal(&path).await
            }),
        ));
    }

    let mut items = Vec::new();
    let mut errors = Vec::new();
    for (path, handle) in handles {
        match handle.await {
            Ok(Ok(info)) => items.push(info),
            Ok(Err(message)) => errors.push(InspectError { path, message }),
            Err(_) => errors.push(InspectError {
                path,
                message: "No se pudo leer el video.".to_string(),
            }),
        }
    }

    BatchInspectResult { items, errors }
}

async fn inspect_audios_batch(paths: Vec<String>) -> BatchInspectResult {
    let sem = Arc::new(Semaphore::new(MAX_INSPECT_CONCURRENCY));
    let mut handles = Vec::with_capacity(paths.len());

    for path in paths {
        let sem_clone = Arc::clone(&sem);
        handles.push((
            path.clone(),
            tokio::spawn(async move {
                let _permit = sem_clone
                    .acquire_owned()
                    .await
                    .map_err(|_| "Proceso interrumpido.".to_string())?;
                inspect_audio_internal(&path).await
            }),
        ));
    }

    let mut items = Vec::new();
    let mut errors = Vec::new();
    for (path, handle) in handles {
        match handle.await {
            Ok(Ok(info)) => items.push(info),
            Ok(Err(message)) => errors.push(InspectError { path, message }),
            Err(_) => errors.push(InspectError {
                path,
                message: "No se pudo leer la canción.".to_string(),
            }),
        }
    }

    BatchInspectResult { items, errors }
}

#[tauri::command]
pub async fn inspect_video(path: String) -> Result<MediaInfo, String> {
    inspect_video_internal(&path).await
}

#[tauri::command]
pub async fn inspect_videos(paths: Vec<String>) -> Result<BatchInspectResult, String> {
    Ok(inspect_videos_batch(paths).await)
}

#[tauri::command]
pub async fn inspect_audio(path: String) -> Result<MediaInfo, String> {
    inspect_audio_internal(&path).await
}

#[tauri::command]
pub async fn inspect_audios(paths: Vec<String>) -> Result<BatchInspectResult, String> {
    Ok(inspect_audios_batch(paths).await)
}

#[tauri::command]
pub async fn resolve_dropped_paths(
    paths: Vec<String>,
    preferred_kind: Option<String>,
) -> Result<DroppedMediaPaths, String> {
    resolve_dropped_paths_internal(paths, preferred_kind)
}

#[tauri::command]
pub async fn scan_media_folder(folder_path: String, kind: String) -> Result<Vec<String>, String> {
    let allowed: &[&str] = match kind.as_str() {
        "video" => VIDEO_EXTENSIONS,
        "audio" => AUDIO_EXTENSIONS,
        _ => return Err("Tipo de carpeta no válido.".to_string()),
    };

    let files = sorted_files_in_dir(Path::new(&folder_path))?;
    Ok(files
        .into_iter()
        .filter(|p| has_extension(p, allowed))
        .map(|p| p.to_string_lossy().to_string())
        .collect())
}

#[tauri::command]
pub async fn detect_encoder() -> Result<String, String> {
    Ok(detect_video_encoder().await.as_ffmpeg_name().to_string())
}

#[tauri::command]
pub async fn export_video(
    app: tauri::AppHandle,
    state: tauri::State<'_, ExportManager>,
    request: ExportRequest,
) -> Result<ExportResult, String> {
    let cancel_rx = state.try_begin()?;
    let _guard = RunningGuard(&state);

    run_export_with_progress(request, cancel_rx, |event| {
        let _ = app.emit("export-progress", event);
    })
    .await
}

#[tauri::command]
pub fn cancel_export(state: tauri::State<'_, ExportManager>) -> bool {
    state.cancel()
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

#[cfg(test)]
mod tests {
    use super::*;

    fn sample_video(path: &str, dur: f64) -> ClipInput {
        ClipInput {
            path: path.to_string(),
            duration_secs: dur,
        }
    }

    fn sample_audio(path: &str, name: &str, dur: f64) -> AudioInput {
        AudioInput {
            path: path.to_string(),
            name: name.to_string(),
            duration_secs: dur,
        }
    }

    #[test]
    fn test_format_chapter_timestamp() {
        assert_eq!(format_chapter_timestamp(0.0, false), "00:00");
        assert_eq!(format_chapter_timestamp(65.9, false), "01:05");
        assert_eq!(format_chapter_timestamp(3599.2, false), "59:59");
        assert_eq!(format_chapter_timestamp(3661.0, true), "01:01:01");
        assert_eq!(format_chapter_timestamp(-5.0, false), "00:00");
    }

    #[test]
    fn test_build_chapters_text() {
        let entries = vec![
            (0.0, "Intro.mp3".to_string()),
            (18.0, "Second Track.wav".to_string()),
            (38.0, "Should Be Dropped.mp3".to_string()),
        ];
        let text = build_chapters_text(&entries, 30.0);
        assert_eq!(text, "00:00 Intro\r\n00:18 Second Track");
    }

    #[test]
    fn test_parse_progress_helpers() {
        assert_eq!(parse_progress_time_secs("out_time_us", "2500000"), Some(2.5));
        assert_eq!(parse_progress_time_secs("out_time_us", "N/A"), None);
        assert_eq!(parse_progress_time_secs("out_time", "00:01:05.500000"), Some(65.5));
        assert_eq!(parse_speed_multiplier("2.45x"), Some(2.45));
        assert_eq!(parse_speed_multiplier("N/A"), None);
    }

    #[test]
    fn test_build_render_plan_single_clip_single_track() {
        let req = ExportRequest {
            videos: vec![sample_video("v1.mp4", 10.0)],
            audios: vec![sample_audio("a1.mp3", "Ambient.mp3", 10.0)],
            output_path: "out.mp4".to_string(),
            duration_mode: DurationMode::CutMusic,
            transition: TransitionType::Fade,
            transition_duration: 1.0,
            quality: QualityPreset::Standard1080p,
            normalize_audio: true,
            generate_chapters: true,
            ..Default::default()
        };
        let plan = build_render_plan(&req).unwrap();
        assert_eq!(plan.video_inputs.len(), 1);
        assert_eq!(plan.audio_inputs.len(), 1);
        assert!(plan.filter_script.contains("scale=1920:1080"));
        assert!(plan.filter_script.contains("fps=30,settb=AVTB,setsar=1,format=yuv420p"));
        assert!(plan.filter_script.contains("loudnorm=I=-14:TP=-1.5:LRA=11"));
        assert!(!plan.filter_script.contains("xfade="));
        assert!(!plan.filter_script.contains("acrossfade="));
    }

    #[test]
    fn test_build_render_plan_loop_videos_with_xfade() {
        let req = ExportRequest {
            videos: vec![sample_video("v1.mp4", 5.0), sample_video("v2.mp4", 5.0)],
            audios: vec![
                sample_audio("a1.mp3", "Track One.mp3", 8.0),
                sample_audio("a2.mp3", "Track Two.mp3", 8.0),
            ],
            output_path: "out.mp4".to_string(),
            duration_mode: DurationMode::LoopVideos,
            transition: TransitionType::Fade,
            transition_duration: 1.0,
            quality: QualityPreset::Fast720p,
            normalize_audio: true,
            generate_chapters: true,
            ..Default::default()
        };
        let plan = build_render_plan(&req).unwrap();
        assert!(plan.video_inputs.len() >= 4);
        assert!((plan.target_duration_secs - 14.0).abs() < 0.01);
        assert_eq!(plan.chapter_entries.len(), 2);
        assert!((plan.chapter_entries[1].0 - 6.0).abs() < 0.01);
        assert!(plan.filter_script.contains("scale=1280:720"));
        assert!(plan.filter_script.contains("xfade=transition=fade:duration=1.000"));
        assert!(plan.filter_script.contains("acrossfade=d=2.000"));
        assert!(plan.filter_script.contains("trim=duration=14.000"));
    }

    #[test]
    fn test_build_render_plan_cut_music_fadeblack_and_none() {
        let req_cut = ExportRequest {
            videos: vec![sample_video("v1.mp4", 4.0), sample_video("v2.mp4", 4.0)],
            audios: vec![sample_audio("a1.mp3", "Long.mp3", 20.0)],
            output_path: "out.mp4".to_string(),
            duration_mode: DurationMode::CutMusic,
            transition: TransitionType::FadeBlack,
            transition_duration: 1.0,
            quality: QualityPreset::High1080p,
            normalize_audio: false,
            generate_chapters: false,
            ..Default::default()
        };
        let plan_cut = build_render_plan(&req_cut).unwrap();
        assert!((plan_cut.target_duration_secs - 7.0).abs() < 0.01);
        assert!(plan_cut.filter_script.contains("xfade=transition=fadeblack:duration=1.000"));
        assert!(plan_cut.filter_script.contains("afade=t=out:st=4.000:d=3.000"));
        assert!(!plan_cut.filter_script.contains("loudnorm"));

        let req_none = ExportRequest {
            transition: TransitionType::None,
            ..req_cut
        };
        let plan_none = build_render_plan(&req_none).unwrap();
        assert!((plan_none.target_duration_secs - 8.0).abs() < 0.01);
        assert!(plan_none.filter_script.contains("concat=n=2:v=1:a=0[vchain]"));
        assert!(!plan_none.filter_script.contains("xfade="));
    }

    #[test]
    fn test_clamp_short_clip_transition() {
        assert_eq!(clamp_xfade(1.5, TransitionType::Slide, 2.0, 2.0), 0.9);
        assert_eq!(clamp_xfade(1.5, TransitionType::Slide, 0.15, 2.0), 0.0);
        assert_eq!(clamp_xfade(1.5, TransitionType::None, 10.0, 10.0), 0.0);
    }

    struct TempDirGuard(PathBuf);
    impl Drop for TempDirGuard {
        fn drop(&mut self) {
            let _ = std::fs::remove_dir_all(&self.0);
        }
    }

    async fn gen_sample_video(ffmpeg: &Path, path: &Path, size: &str, color: &str, dur: &str) {
        let status = new_command(ffmpeg)
            .args([
                "-hide_banner",
                "-loglevel",
                "error",
                "-y",
                "-f",
                "lavfi",
                "-i",
                &format!("color=c={color}:s={size}:r=24:d={dur}"),
                "-c:v",
                "libx264",
                "-preset",
                "ultrafast",
                "-pix_fmt",
                "yuv420p",
                &path.to_string_lossy(),
            ])
            .status()
            .await
            .expect("spawn ffmpeg for sample video");
        assert!(status.success(), "failed to generate sample video");
    }

    async fn gen_sample_audio(ffmpeg: &Path, path: &Path, freq: &str, dur: &str) {
        let status = new_command(ffmpeg)
            .args([
                "-hide_banner",
                "-loglevel",
                "error",
                "-y",
                "-f",
                "lavfi",
                "-i",
                &format!("sine=frequency={freq}:duration={dur}"),
                "-c:a",
                "aac",
                "-b:a",
                "128k",
                &path.to_string_lossy(),
            ])
            .status()
            .await
            .expect("spawn ffmpeg for sample audio");
        assert!(status.success(), "failed to generate sample audio");
    }

    #[tokio::test]
    async fn test_real_ffmpeg_pipeline_and_cancellation() {
        let ffmpeg = resolve_sidecar_path("ffmpeg").expect("ffmpeg sidecar must exist");
        let temp_dir = std::env::temp_dir().join(format!(
            "clipfuse_test_{}_{}",
            std::process::id(),
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_millis()
        ));
        std::fs::create_dir_all(&temp_dir).unwrap();
        let _dir_guard = TempDirGuard(temp_dir.clone());

        let v1 = temp_dir.join("clip1.mp4");
        let v2 = temp_dir.join("clip2.mp4");
        let a1 = temp_dir.join("track_one.m4a");
        let a2 = temp_dir.join("track_two.m4a");

        gen_sample_video(&ffmpeg, &v1, "320x240", "blue", "2").await;
        gen_sample_video(&ffmpeg, &v2, "400x200", "red", "2").await;
        gen_sample_audio(&ffmpeg, &a1, "440", "3").await;
        gen_sample_audio(&ffmpeg, &a2, "550", "3").await;

        let info_v1 = inspect_video_internal(&v1.to_string_lossy()).await.unwrap();
        let info_v2 = inspect_video_internal(&v2.to_string_lossy()).await.unwrap();
        let info_a1 = inspect_audio_internal(&a1.to_string_lossy()).await.unwrap();
        let info_a2 = inspect_audio_internal(&a2.to_string_lossy()).await.unwrap();

        assert!((info_v1.duration_secs - 2.0).abs() < 0.2);
        assert_eq!(info_v1.width, Some(320));
        assert_eq!(info_v1.height, Some(240));
        let thumb_path = info_v1.thumbnail_path.as_ref().expect("thumbnail generated");
        assert!(std::fs::metadata(thumb_path).unwrap().len() > 0);
        let _ = std::fs::remove_file(thumb_path);
        if let Some(ref t2) = info_v2.thumbnail_path {
            let _ = std::fs::remove_file(t2);
        }

        let detected = detect_video_encoder().await;
        println!("Detected video encoder: {}", detected.as_ffmpeg_name());

        // 1. LoopVideos + Fade + loudnorm + chapters
        let out_loop = temp_dir.join("out_loop.mp4");
        let (_tx_loop, rx_loop) = oneshot::channel();
        let mut progress_events = Vec::new();
        let req_loop = ExportRequest {
            videos: vec![
                sample_video(&v1.to_string_lossy(), info_v1.duration_secs),
                sample_video(&v2.to_string_lossy(), info_v2.duration_secs),
            ],
            audios: vec![
                sample_audio(&a1.to_string_lossy(), &info_a1.file_name, info_a1.duration_secs),
                sample_audio(&a2.to_string_lossy(), &info_a2.file_name, info_a2.duration_secs),
            ],
            output_path: out_loop.to_string_lossy().to_string(),
            duration_mode: DurationMode::LoopVideos,
            transition: TransitionType::Fade,
            transition_duration: 0.5,
            quality: QualityPreset::Fast720p,
            normalize_audio: true,
            generate_chapters: true,
            ..Default::default()
        };

        let res_loop = run_export_with_progress(req_loop, rx_loop, |evt| {
            progress_events.push(evt);
        })
        .await
        .expect("loop export should succeed");

        assert!(!res_loop.cancelled);
        assert!(progress_events.iter().any(|e| e.stage == "preparing"));
        assert!(progress_events.iter().any(|e| e.stage == "done" && (e.percent - 100.0).abs() < 0.01));

        let probed_loop = run_ffprobe_json(
            &out_loop.to_string_lossy(),
            "format=duration:stream=width,height,codec_type",
        )
        .await
        .unwrap();
        let loop_dur: f64 = probed_loop
            .format
            .unwrap()
            .duration
            .unwrap()
            .parse()
            .unwrap();
        let loop_streams = probed_loop.streams.unwrap();
        let v_stream = loop_streams
            .iter()
            .find(|s| s.codec_type.as_deref() == Some("video"))
            .expect("output has video stream");
        assert_eq!(v_stream.width, Some(1280));
        assert_eq!(v_stream.height, Some(720));
        assert!(loop_streams.iter().any(|s| s.codec_type.as_deref() == Some("audio")));
        println!("Loop export duration: {loop_dur:.2}s (expected ~{:.2}s)", res_loop.duration_secs);
        assert!((loop_dur - res_loop.duration_secs).abs() < 0.4);

        let chapters_path = PathBuf::from(res_loop.chapters_path.expect("chapters path set"));
        let chapters_text = std::fs::read_to_string(&chapters_path).unwrap();
        println!("Chapters:\n{chapters_text}");
        assert!(chapters_text.starts_with("00:00 track_one"));
        assert!(chapters_text.contains("track_two"));

        // 2. CutMusic mode (video duration ~3.5s < audio ~4.8s -> fades out audio)
        let out_cut = temp_dir.join("out_cut.mp4");
        let (_tx_cut, rx_cut) = oneshot::channel();
        let req_cut = ExportRequest {
            videos: vec![
                sample_video(&v1.to_string_lossy(), info_v1.duration_secs),
                sample_video(&v2.to_string_lossy(), info_v2.duration_secs),
            ],
            audios: vec![
                sample_audio(&a1.to_string_lossy(), &info_a1.file_name, info_a1.duration_secs),
                sample_audio(&a2.to_string_lossy(), &info_a2.file_name, info_a2.duration_secs),
            ],
            output_path: out_cut.to_string_lossy().to_string(),
            duration_mode: DurationMode::CutMusic,
            transition: TransitionType::FadeBlack,
            transition_duration: 0.5,
            quality: QualityPreset::Fast720p,
            normalize_audio: false,
            generate_chapters: false,
            ..Default::default()
        };

        let res_cut = run_export_with_progress(req_cut, rx_cut, |_| {})
            .await
            .expect("cut export should succeed");
        assert!(!res_cut.cancelled);
        assert!(res_cut.chapters_path.is_none());

        let probed_cut = run_ffprobe_json(&out_cut.to_string_lossy(), "format=duration")
            .await
            .unwrap();
        let cut_dur: f64 = probed_cut.format.unwrap().duration.unwrap().parse().unwrap();
        println!("Cut export duration: {cut_dur:.2}s (expected ~{:.2}s)", res_cut.duration_secs);
        assert!((cut_dur - res_cut.duration_secs).abs() < 0.4);

        // 3. Cancellation test (pre-cancelled signal immediately kills & cleans up)
        let out_cancel = temp_dir.join("out_cancel.mp4");
        let (tx_cancel, rx_cancel) = oneshot::channel();
        let _ = tx_cancel.send(());
        let req_cancel = ExportRequest {
            videos: vec![sample_video(&v1.to_string_lossy(), info_v1.duration_secs)],
            audios: vec![sample_audio(&a1.to_string_lossy(), &info_a1.file_name, info_a1.duration_secs)],
            output_path: out_cancel.to_string_lossy().to_string(),
            duration_mode: DurationMode::LoopVideos,
            transition: TransitionType::None,
            transition_duration: 0.0,
            quality: QualityPreset::Fast720p,
            normalize_audio: false,
            generate_chapters: false,
            ..Default::default()
        };
        let res_cancel = run_export_with_progress(req_cancel, rx_cancel, |_| {})
            .await
            .expect("cancel export should return Ok");
        assert!(res_cancel.cancelled);
        assert!(!out_cancel.exists());
    }

    fn make_temp_test_dir(tag: &str) -> (PathBuf, TempDirGuard) {
        let temp_dir = std::env::temp_dir().join(format!(
            "clipfuse_{tag}_{}_{}",
            std::process::id(),
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_millis()
        ));
        std::fs::create_dir_all(&temp_dir).unwrap();
        let guard = TempDirGuard(temp_dir.clone());
        (temp_dir, guard)
    }

    async fn gen_sample_video_opts(
        ffmpeg: &Path,
        path: &Path,
        size: &str,
        fps: &str,
        color: &str,
        dur: &str,
        with_audio: bool,
    ) {
        let mut cmd = new_command(ffmpeg);
        cmd.args([
            "-hide_banner",
            "-loglevel",
            "error",
            "-y",
            "-f",
            "lavfi",
            "-i",
            &format!("color=c={color}:s={size}:r={fps}:d={dur}"),
        ]);
        if with_audio {
            cmd.args(["-f", "lavfi", "-i", &format!("sine=frequency=880:duration={dur}")]);
        }
        cmd.args([
            "-c:v",
            "libx264",
            "-preset",
            "ultrafast",
            "-pix_fmt",
            "yuv420p",
        ]);
        if with_audio {
            cmd.args(["-c:a", "aac", "-shortest"]);
        }
        cmd.arg(path);
        let status = cmd.status().await.expect("spawn ffmpeg for custom video");
        assert!(status.success(), "failed to generate custom video");
    }

    #[tokio::test]
    async fn test_edge_single_video_single_track() {
        let ffmpeg = resolve_sidecar_path("ffmpeg").unwrap();
        let (temp_dir, _guard) = make_temp_test_dir("single");

        let v1 = temp_dir.join("solo.mp4");
        let a1 = temp_dir.join("Mi Cancion.m4a");
        gen_sample_video(&ffmpeg, &v1, "320x180", "green", "2").await;
        gen_sample_audio(&ffmpeg, &a1, "330", "3.2").await;

        let iv = inspect_video_internal(&v1.to_string_lossy()).await.unwrap();
        let ia = inspect_audio_internal(&a1.to_string_lossy()).await.unwrap();
        if let Some(ref t) = iv.thumbnail_path {
            let _ = std::fs::remove_file(t);
        }

        let out_loop = temp_dir.join("solo_loop.mp4");
        let (_tx1, rx1) = oneshot::channel();
        let res_loop = run_export_with_progress(
            ExportRequest {
                videos: vec![sample_video(&v1.to_string_lossy(), iv.duration_secs)],
                audios: vec![sample_audio(&a1.to_string_lossy(), &ia.file_name, ia.duration_secs)],
                output_path: out_loop.to_string_lossy().to_string(),
                duration_mode: DurationMode::LoopVideos,
                transition: TransitionType::Fade,
                transition_duration: 1.0,
                quality: QualityPreset::Fast720p,
                normalize_audio: true,
                generate_chapters: true,
                ..Default::default()
            },
            rx1,
            |_| {},
        )
        .await
        .expect("single loop export should succeed");

        assert!(!res_loop.cancelled);
        let probed_loop = run_ffprobe_json(&out_loop.to_string_lossy(), "format=duration")
            .await
            .unwrap();
        let loop_dur: f64 = probed_loop.format.unwrap().duration.unwrap().parse().unwrap();
        println!("Single Loop duration: {loop_dur:.2}s (expected ~{:.2}s)", res_loop.duration_secs);
        assert!((loop_dur - res_loop.duration_secs).abs() < 0.4);
        let ch_text = std::fs::read_to_string(res_loop.chapters_path.unwrap()).unwrap();
        assert_eq!(ch_text, "00:00 Mi Cancion");

        let out_cut = temp_dir.join("solo_cut.mp4");
        let (_tx2, rx2) = oneshot::channel();
        let res_cut = run_export_with_progress(
            ExportRequest {
                videos: vec![sample_video(&v1.to_string_lossy(), iv.duration_secs)],
                audios: vec![sample_audio(&a1.to_string_lossy(), &ia.file_name, ia.duration_secs)],
                output_path: out_cut.to_string_lossy().to_string(),
                duration_mode: DurationMode::CutMusic,
                transition: TransitionType::Fade,
                transition_duration: 1.0,
                quality: QualityPreset::Fast720p,
                normalize_audio: true,
                generate_chapters: true,
                ..Default::default()
            },
            rx2,
            |_| {},
        )
        .await
        .expect("single cut export should succeed");

        let probed_cut = run_ffprobe_json(&out_cut.to_string_lossy(), "format=duration")
            .await
            .unwrap();
        let cut_dur: f64 = probed_cut.format.unwrap().duration.unwrap().parse().unwrap();
        println!("Single Cut duration: {cut_dur:.2}s (expected ~{:.2}s)", res_cut.duration_secs);
        assert!((cut_dur - res_cut.duration_secs).abs() < 0.4);
    }

    #[tokio::test]
    async fn test_edge_mixed_aspect_ratios_and_fps() {
        let ffmpeg = resolve_sidecar_path("ffmpeg").unwrap();
        let (temp_dir, _guard) = make_temp_test_dir("mixed");

        let v_vert = temp_dir.join("vertical_audio.mp4");
        let v_wide = temp_dir.join("ultrawide_60.mp4");
        let v_43 = temp_dir.join("classic_25.mp4");
        let a1 = temp_dir.join("bg.m4a");

        gen_sample_video_opts(&ffmpeg, &v_vert, "360x640", "24", "purple", "2", true).await;
        gen_sample_video_opts(&ffmpeg, &v_wide, "640x240", "60", "orange", "2", false).await;
        gen_sample_video_opts(&ffmpeg, &v_43, "480x360", "25", "teal", "2", false).await;
        gen_sample_audio(&ffmpeg, &a1, "261", "6").await;

        let i1 = inspect_video_internal(&v_vert.to_string_lossy()).await.unwrap();
        let i2 = inspect_video_internal(&v_wide.to_string_lossy()).await.unwrap();
        let i3 = inspect_video_internal(&v_43.to_string_lossy()).await.unwrap();
        let ia = inspect_audio_internal(&a1.to_string_lossy()).await.unwrap();
        for info in [&i1, &i2, &i3] {
            if let Some(ref t) = info.thumbnail_path {
                let _ = std::fs::remove_file(t);
            }
        }

        let out = temp_dir.join("mixed_out.mp4");
        let (_tx, rx) = oneshot::channel();
        let res = run_export_with_progress(
            ExportRequest {
                videos: vec![
                    sample_video(&v_vert.to_string_lossy(), i1.duration_secs),
                    sample_video(&v_wide.to_string_lossy(), i2.duration_secs),
                    sample_video(&v_43.to_string_lossy(), i3.duration_secs),
                ],
                audios: vec![sample_audio(&a1.to_string_lossy(), &ia.file_name, ia.duration_secs)],
                output_path: out.to_string_lossy().to_string(),
                duration_mode: DurationMode::CutMusic,
                transition: TransitionType::Slide,
                transition_duration: 0.5,
                quality: QualityPreset::Fast720p,
                normalize_audio: false,
                generate_chapters: false,
                ..Default::default()
            },
            rx,
            |_| {},
        )
        .await
        .expect("mixed aspect/fps export should succeed");

        let probed = run_ffprobe_json(
            &out.to_string_lossy(),
            "format=duration:stream=width,height,codec_type",
        )
        .await
        .unwrap();
        let dur: f64 = probed.format.unwrap().duration.unwrap().parse().unwrap();
        let streams = probed.streams.unwrap();
        let v_stream = streams
            .iter()
            .find(|s| s.codec_type.as_deref() == Some("video"))
            .unwrap();
        let audio_count = streams
            .iter()
            .filter(|s| s.codec_type.as_deref() == Some("audio"))
            .count();

        assert_eq!(v_stream.width, Some(1280));
        assert_eq!(v_stream.height, Some(720));
        assert_eq!(audio_count, 1);
        println!("Mixed export duration: {dur:.2}s (expected ~{:.2}s)", res.duration_secs);
        assert!((dur - res.duration_secs).abs() < 0.4);
    }

    #[tokio::test]
    async fn test_edge_mid_render_cancellation() {
        let ffmpeg = resolve_sidecar_path("ffmpeg").unwrap();
        let (temp_dir, _guard) = make_temp_test_dir("midcancel");

        let v1 = temp_dir.join("clip.mp4");
        let a1 = temp_dir.join("long.m4a");
        gen_sample_video(&ffmpeg, &v1, "640x360", "navy", "2").await;
        gen_sample_audio(&ffmpeg, &a1, "440", "18").await;

        let iv = inspect_video_internal(&v1.to_string_lossy()).await.unwrap();
        let ia = inspect_audio_internal(&a1.to_string_lossy()).await.unwrap();
        if let Some(ref t) = iv.thumbnail_path {
            let _ = std::fs::remove_file(t);
        }

        let out = temp_dir.join("cancelled_mid.mp4");
        let (tx, rx) = oneshot::channel();
        let tx_slot = std::cell::RefCell::new(Some(tx));
        let mut saw_encoding = false;

        let res = run_export_with_progress(
            ExportRequest {
                videos: vec![sample_video(&v1.to_string_lossy(), iv.duration_secs)],
                audios: vec![sample_audio(&a1.to_string_lossy(), &ia.file_name, ia.duration_secs)],
                output_path: out.to_string_lossy().to_string(),
                duration_mode: DurationMode::LoopVideos,
                transition: TransitionType::Fade,
                transition_duration: 0.5,
                quality: QualityPreset::Standard1080p,
                normalize_audio: true,
                generate_chapters: true,
                ..Default::default()
            },
            rx,
            |evt| {
                if evt.stage == "encoding" {
                    saw_encoding = true;
                    if let Some(sender) = tx_slot.borrow_mut().take() {
                        let _ = sender.send(());
                    }
                }
            },
        )
        .await
        .expect("mid-render cancel should return Ok");

        assert!(saw_encoding, "should observe encoding progress before cancel");
        assert!(res.cancelled, "result should be marked cancelled");
        assert!(!out.exists(), "partial output file must be deleted on cancel");
        assert!(!out.with_extension("txt").exists(), "chapters must not be written on cancel");
    }

    #[tokio::test]
    async fn test_edge_missing_and_corrupt_files() {
        let ffmpeg = resolve_sidecar_path("ffmpeg").unwrap();
        let (temp_dir, _guard) = make_temp_test_dir("errors");

        let valid_v = temp_dir.join("valid.mp4");
        let valid_a = temp_dir.join("valid.m4a");
        let corrupt_v = temp_dir.join("corrupt.mp4");
        let corrupt_a = temp_dir.join("corrupt.mp3");
        let missing_v = temp_dir.join("does_not_exist.mp4");
        let ignored_txt = temp_dir.join("notes.txt");

        gen_sample_video(&ffmpeg, &valid_v, "320x240", "black", "1").await;
        gen_sample_audio(&ffmpeg, &valid_a, "440", "1").await;
        std::fs::write(&corrupt_v, b"not a valid video file").unwrap();
        std::fs::write(&corrupt_a, b"not a valid audio file").unwrap();
        std::fs::write(&ignored_txt, b"ignore me").unwrap();

        let err_missing = inspect_video_internal(&missing_v.to_string_lossy())
            .await
            .unwrap_err();
        let err_corrupt_v = inspect_video_internal(&corrupt_v.to_string_lossy())
            .await
            .unwrap_err();
        let err_corrupt_a = inspect_audio_internal(&corrupt_a.to_string_lossy())
            .await
            .unwrap_err();

        for msg in [&err_missing, &err_corrupt_v, &err_corrupt_a] {
            let lower = msg.to_lowercase();
            assert!(!lower.contains("ffprobe"), "leaked jargon: {msg}");
            assert!(!lower.contains("ffmpeg"), "leaked jargon: {msg}");
            assert!(!lower.contains("moov"), "leaked jargon: {msg}");
        }

        let batch = inspect_videos_batch(vec![
            valid_v.to_string_lossy().to_string(),
            corrupt_v.to_string_lossy().to_string(),
            missing_v.to_string_lossy().to_string(),
        ])
        .await;
        assert_eq!(batch.items.len(), 1);
        assert_eq!(batch.errors.len(), 2);
        if let Some(ref t) = batch.items[0].thumbnail_path {
            let _ = std::fs::remove_file(t);
        }

        let dropped = resolve_dropped_paths_internal(
            vec![temp_dir.to_string_lossy().to_string()],
            None,
        )
        .unwrap();
        assert_eq!(dropped.video_paths.len(), 2); // valid.mp4 + corrupt.mp4
        assert_eq!(dropped.audio_paths.len(), 2); // valid.m4a + corrupt.mp3

        let dropped_files = resolve_dropped_paths_internal(
            vec![
                valid_v.to_string_lossy().to_string(),
                ignored_txt.to_string_lossy().to_string(),
            ],
            Some("video".to_string()),
        )
        .unwrap();
        assert_eq!(dropped_files.video_paths.len(), 1);
        assert_eq!(dropped_files.audio_paths.len(), 0);
        assert_eq!(dropped_files.unsupported_count, 1);
    }

    #[test]
    fn test_build_render_plan_advanced_overrides() {
        let req_custom = ExportRequest {
            videos: vec![sample_video("v1.mp4", 6.0)],
            audios: vec![
                sample_audio("a1.mp3", "One.mp3", 10.0),
                sample_audio("a2.mp3", "Two.mp3", 10.0),
            ],
            output_path: "out.mp4".to_string(),
            duration_mode: DurationMode::LoopVideos,
            transition: TransitionType::Fade,
            transition_duration: 1.0,
            quality: QualityPreset::Standard1080p,
            normalize_audio: true,
            generate_chapters: true,
            custom_width: Some(2561), // Odd -> rounded down to even 2560
            custom_height: Some(1441), // Odd -> rounded down to even 1440
            fps: Some(60),
            encoder_override: Some("libx264".to_string()),
            crf: Some(18),
            encoding_preset: Some("medium".to_string()),
            audio_bitrate_kbps: Some(256),
            audio_crossfade_secs: Some(3.0),
        };

        let plan = build_render_plan(&req_custom).unwrap();
        assert!(plan.filter_script.contains("scale=2560:1440"));
        assert!(plan.filter_script.contains("fps=60,settb=AVTB,setsar=1,format=yuv420p"));
        assert!(plan.filter_script.contains("acrossfade=d=3.000"));
        assert!((plan.target_duration_secs - 17.0).abs() < 0.01);
        assert!((plan.chapter_entries[1].0 - 7.0).abs() < 0.01);

        let req_no_xfade = ExportRequest {
            audio_crossfade_secs: Some(0.0),
            ..req_custom
        };
        let plan_no_xfade = build_render_plan(&req_no_xfade).unwrap();
        assert!(plan_no_xfade.filter_script.contains("concat=n=2:v=0:a=1"));
        assert!(!plan_no_xfade.filter_script.contains("acrossfade="));
        assert!((plan_no_xfade.target_duration_secs - 20.0).abs() < 0.01);

        assert_eq!(
            VideoEncoder::Libx264.build_args(QualityPreset::Standard1080p, Some(18), Some("slow")),
            vec!["-c:v", "libx264", "-preset", "slow", "-crf", "18"]
        );
        assert_eq!(
            VideoEncoder::Nvenc.build_args(QualityPreset::Standard1080p, Some(20), Some("fast")),
            vec!["-c:v", "h264_nvenc", "-preset", "p4", "-cq", "20", "-b:v", "0"]
        );
        assert_eq!(
            VideoEncoder::Qsv.build_args(QualityPreset::Standard1080p, Some(21), Some("medium")),
            vec!["-c:v", "h264_qsv", "-preset", "medium", "-global_quality", "21"]
        );
        assert_eq!(
            VideoEncoder::Amf.build_args(QualityPreset::Standard1080p, Some(22), Some("ultrafast")),
            vec!["-c:v", "h264_amf", "-quality", "speed", "-rc", "cqp", "-qp_i", "22", "-qp_p", "22"]
        );
    }

    #[tokio::test]
    async fn test_real_advanced_export_and_encoder_fallback() {
        let ffmpeg = resolve_sidecar_path("ffmpeg").unwrap();
        let (temp_dir, _guard) = make_temp_test_dir("advanced");

        let v1 = temp_dir.join("clip.mp4");
        let a1 = temp_dir.join("song1.m4a");
        let a2 = temp_dir.join("song2.m4a");
        gen_sample_video(&ffmpeg, &v1, "480x270", "blue", "2").await;
        gen_sample_audio(&ffmpeg, &a1, "440", "2").await;
        gen_sample_audio(&ffmpeg, &a2, "520", "2").await;

        let iv = inspect_video_internal(&v1.to_string_lossy()).await.unwrap();
        let ia1 = inspect_audio_internal(&a1.to_string_lossy()).await.unwrap();
        let ia2 = inspect_audio_internal(&a2.to_string_lossy()).await.unwrap();
        if let Some(ref t) = iv.thumbnail_path {
            let _ = std::fs::remove_file(t);
        }

        let out = temp_dir.join("advanced_out.mp4");
        let (_tx, rx) = oneshot::channel();
        let res = run_export_with_progress(
            ExportRequest {
                videos: vec![sample_video(&v1.to_string_lossy(), iv.duration_secs)],
                audios: vec![
                    sample_audio(&a1.to_string_lossy(), &ia1.file_name, ia1.duration_secs),
                    sample_audio(&a2.to_string_lossy(), &ia2.file_name, ia2.duration_secs),
                ],
                output_path: out.to_string_lossy().to_string(),
                duration_mode: DurationMode::LoopVideos,
                transition: TransitionType::Fade,
                transition_duration: 0.5,
                quality: QualityPreset::Standard1080p,
                normalize_audio: false,
                generate_chapters: false,
                custom_width: Some(640),
                custom_height: Some(360),
                fps: Some(24),
                encoder_override: Some("h264_nvenc".to_string()), // Falls back safely to libx264 if NVENC fails
                crf: Some(26),
                encoding_preset: Some("ultrafast".to_string()),
                audio_bitrate_kbps: Some(128),
                audio_crossfade_secs: Some(0.0),
            },
            rx,
            |_| {},
        )
        .await
        .expect("advanced export with encoder fallback should succeed");

        assert!(!res.cancelled);
        let probed = run_ffprobe_json(
            &out.to_string_lossy(),
            "format=duration:stream=width,height,codec_type",
        )
        .await
        .unwrap();
        let dur: f64 = probed.format.unwrap().duration.unwrap().parse().unwrap();
        let v_stream = probed
            .streams
            .unwrap()
            .into_iter()
            .find(|s| s.codec_type.as_deref() == Some("video"))
            .unwrap();
        assert_eq!(v_stream.width, Some(640));
        assert_eq!(v_stream.height, Some(360));
        println!(
            "Advanced export encoder={} size=640x360 dur={dur:.2}s (expected ~{:.2}s)",
            res.encoder_used, res.duration_secs
        );
        assert!((dur - 4.0).abs() < 0.4);
    }
}
