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

export type DurationMode = "loopVideos" | "cutMusic";
export type TransitionType = "fade" | "fadeBlack" | "slide" | "none";
export type TransitionDuration = 0.5 | 1 | 1.5;
export type QualityPreset = "standard1080p" | "high1080p" | "fast720p";

export interface AppSettings {
  durationMode: DurationMode;
  transition: TransitionType;
  transitionDuration: TransitionDuration;
  quality: QualityPreset;
  normalizeAudio: boolean;
  generateChapters: boolean;
  darkMode: boolean;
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
