export interface MediaInfo {
  path: string;
  fileName: string;
  durationSecs: number;
  width?: number | null;
  height?: number | null;
  thumbnailPath?: string | null;
}

export interface InspectError {
  path: string;
  message: string;
}

export interface BatchInspectResult {
  items: MediaInfo[];
  errors: InspectError[];
}

export interface DroppedMediaPaths {
  videoPaths: string[];
  audioPaths: string[];
  unsupportedCount: number;
}

export interface ClipInput {
  path: string;
  durationSecs: number;
}

export interface AudioInput {
  path: string;
  name: string;
  durationSecs: number;
}

export interface ExportRequest {
  videos: ClipInput[];
  audios: AudioInput[];
  outputPath: string;
  durationMode: DurationMode;
  transition: TransitionType;
  transitionDuration: number;
  quality: QualityPreset;
  normalizeAudio: boolean;
  generateChapters: boolean;
  customWidth?: number;
  customHeight?: number;
  fps?: number;
  encoderOverride?: EncoderPreference;
  crf?: number;
  encodingPreset?: EncodingPreset;
  audioBitrateKbps?: AudioBitrateKbps;
  audioCrossfadeSecs?: number;
}

export interface VideoItem {
  id: string;
  path: string;
  fileName: string;
  durationSecs: number;
  width?: number | null;
  height?: number | null;
  thumbnailUrl?: string | null;
}

export interface AudioItem {
  id: string;
  path: string;
  fileName: string;
  displayName: string;
  durationSecs: number;
}

import type { LanguageId } from "../i18n";

export type ThemeId = "light" | "dark";
export type StartupBehavior = "resume" | "fresh";

export interface AppBuildInfo {
  name: string;
  version: string;
  os: string;
  arch: string;
}

export type UpdateStatus =
  | "upToDate"
  | "updateAvailable"
  | "noReleases"
  | "offline"
  | "rateLimited"
  | "error";

export interface UpdateCheckResult {
  status: UpdateStatus;
  currentVersion: string;
  latestVersion?: string | null;
  releaseName?: string | null;
  releaseUrl?: string | null;
  releaseNotes?: string | null;
  assetName?: string | null;
  assetUrl?: string | null;
  assetSize?: number | null;
  downloadedPath?: string | null;
}

export interface UpdateDownloadProgress {
  downloadedBytes: number;
  totalBytes?: number | null;
  percent?: number | null;
}

export interface DownloadedUpdate {
  filePath: string;
  fileName: string;
}

export type DurationMode = "loopVideos" | "cutMusic";
export type TransitionType = "fade" | "fadeBlack" | "slide" | "none";
export type TransitionDuration = 0.5 | 1 | 1.5;
export type QualityPreset = "standard1080p" | "high1080p" | "fast720p";

export type ResolutionPreset = "720p" | "1080p" | "1440p" | "4k" | "custom";
export type VideoFps = 24 | 30 | 60;
export type EncoderPreference = "auto" | "libx264" | "h264_nvenc" | "h264_qsv" | "h264_amf";
export type EncodingPreset = "ultrafast" | "veryfast" | "fast" | "medium" | "slow";
export type AudioBitrateKbps = 128 | 192 | 256 | 320;

export interface RenderProfileConfig {
  durationMode: DurationMode;
  transition: TransitionType;
  transitionDuration: TransitionDuration;
  quality: QualityPreset;
  normalizeAudio: boolean;
  generateChapters: boolean;
  resolutionPreset: ResolutionPreset;
  customWidth: number;
  customHeight: number;
  fps: VideoFps;
  encoder: EncoderPreference;
  crf: number;
  encodingPreset: EncodingPreset;
  audioBitrateKbps: AudioBitrateKbps;
  audioCrossfadeSecs: number;
}

export interface RenderProfile {
  id: string;
  name: string;
  builtIn: boolean;
  config: RenderProfileConfig;
}

export interface AppSettings extends RenderProfileConfig {
  language: LanguageId;
  theme: ThemeId;
  advancedMode: boolean;
  startupBehavior: StartupBehavior;
  autoDownloadUpdates: boolean;
  activeProfileId: string | null;
}

export type ExportStage = "idle" | "preparing" | "encoding" | "done" | "cancelled" | "error";

export interface ExportProgressEvent {
  percent: number;
  currentSecs: number;
  totalSecs: number;
  etaSecs?: number | null;
  stage: string;
}

export interface ExportResult {
  outputPath: string;
  chaptersPath?: string | null;
  encoderUsed: string;
  durationSecs: number;
  cancelled: boolean;
}

export interface ExportModalState {
  stage: ExportStage;
  percent: number;
  currentSecs: number;
  totalSecs: number;
  etaSecs: number | null;
  isCancelling: boolean;
  outputPath: string | null;
  chaptersPath: string | null;
  errorMessage: string | null;
}

export const INITIAL_EXPORT_MODAL_STATE: ExportModalState = {
  stage: "idle",
  percent: 0,
  currentSecs: 0,
  totalSecs: 0,
  etaSecs: null,
  isCancelling: false,
  outputPath: null,
  chaptersPath: null,
  errorMessage: null,
};
