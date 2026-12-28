import type {
  AppSettings,
  AudioBitrateKbps,
  EncodingPreset,
  QualityPreset,
  RenderProfile,
  RenderProfileConfig,
  ResolutionPreset,
} from "../types/media";

export const RESOLUTION_DIMENSIONS: Record<
  Exclude<ResolutionPreset, "custom">,
  { width: number; height: number; label: string }
> = {
  "720p": { width: 1280, height: 720, label: "720p (1280×720)" },
  "1080p": { width: 1920, height: 1080, label: "1080p (1920×1080)" },
  "1440p": { width: 2560, height: 1440, label: "1440p (2560×1440)" },
  "4k": { width: 3840, height: 2160, label: "4K (3840×2160)" },
};

export const BUILT_IN_PROFILES: RenderProfile[] = [
  {
    id: "builtin-standard-1080p",
    name: "Estándar 1080p",
    builtIn: true,
    config: {
      durationMode: "loopVideos",
      transition: "fade",
      transitionDuration: 1,
      quality: "standard1080p",
      normalizeAudio: true,
      generateChapters: true,
      resolutionPreset: "1080p",
      customWidth: 1920,
      customHeight: 1080,
      fps: 30,
      encoder: "auto",
      crf: 23,
      encodingPreset: "veryfast",
      audioBitrateKbps: 192,
      audioCrossfadeSecs: 2,
    },
  },
  {
    id: "builtin-high-1080p",
    name: "Alta calidad 1080p",
    builtIn: true,
    config: {
      durationMode: "loopVideos",
      transition: "fade",
      transitionDuration: 1,
      quality: "high1080p",
      normalizeAudio: true,
      generateChapters: true,
      resolutionPreset: "1080p",
      customWidth: 1920,
      customHeight: 1080,
      fps: 30,
      encoder: "auto",
      crf: 19,
      encodingPreset: "fast",
      audioBitrateKbps: 256,
      audioCrossfadeSecs: 2,
    },
  },
  {
    id: "builtin-fast-720p",
    name: "Rápido 720p",
    builtIn: true,
    config: {
      durationMode: "loopVideos",
      transition: "fade",
      transitionDuration: 1,
      quality: "fast720p",
      normalizeAudio: true,
      generateChapters: true,
      resolutionPreset: "720p",
      customWidth: 1280,
      customHeight: 720,
      fps: 30,
      encoder: "auto",
      crf: 25,
      encodingPreset: "veryfast",
      audioBitrateKbps: 128,
      audioCrossfadeSecs: 2,
    },
  },
];

export const DEFAULT_PROFILE_CONFIG: RenderProfileConfig = BUILT_IN_PROFILES[0].config;

export function qualityPresetToAdvanced(quality: QualityPreset): {
  resolutionPreset: Exclude<ResolutionPreset, "custom">;
  customWidth: number;
  customHeight: number;
  crf: number;
  encodingPreset: EncodingPreset;
  audioBitrateKbps: AudioBitrateKbps;
} {
  switch (quality) {
    case "high1080p":
      return {
        resolutionPreset: "1080p",
        customWidth: 1920,
        customHeight: 1080,
        crf: 19,
        encodingPreset: "fast",
        audioBitrateKbps: 256,
      };
    case "fast720p":
      return {
        resolutionPreset: "720p",
        customWidth: 1280,
        customHeight: 720,
        crf: 25,
        encodingPreset: "veryfast",
        audioBitrateKbps: 128,
      };
    case "standard1080p":
    default:
      return {
        resolutionPreset: "1080p",
        customWidth: 1920,
        customHeight: 1080,
        crf: 23,
        encodingPreset: "veryfast",
        audioBitrateKbps: 192,
      };
  }
}

export function resolveDimensionsFromSettings(settings: RenderProfileConfig): {
  width: number;
  height: number;
} {
  if (settings.resolutionPreset === "custom") {
    const w = Math.min(7680, Math.max(256, Math.floor(settings.customWidth / 2) * 2));
    const h = Math.min(7680, Math.max(256, Math.floor(settings.customHeight / 2) * 2));
    return { width: w, height: h };
  }
  const preset = RESOLUTION_DIMENSIONS[settings.resolutionPreset];
  return { width: preset.width, height: preset.height };
}

export function extractProfileConfig(settings: AppSettings): RenderProfileConfig {
  return {
    durationMode: settings.durationMode,
    transition: settings.transition,
    transitionDuration: settings.transitionDuration,
    quality: settings.quality,
    normalizeAudio: settings.normalizeAudio,
    generateChapters: settings.generateChapters,
    resolutionPreset: settings.resolutionPreset,
    customWidth: settings.customWidth,
    customHeight: settings.customHeight,
    fps: settings.fps,
    encoder: settings.encoder,
    crf: settings.crf,
    encodingPreset: settings.encodingPreset,
    audioBitrateKbps: settings.audioBitrateKbps,
    audioCrossfadeSecs: settings.audioCrossfadeSecs,
  };
}

export function profileConfigsMatch(
  a: RenderProfileConfig,
  b: RenderProfileConfig
): boolean {
  return (
    a.durationMode === b.durationMode &&
    a.transition === b.transition &&
    a.transitionDuration === b.transitionDuration &&
    a.quality === b.quality &&
    a.normalizeAudio === b.normalizeAudio &&
    a.generateChapters === b.generateChapters &&
    a.resolutionPreset === b.resolutionPreset &&
    a.customWidth === b.customWidth &&
    a.customHeight === b.customHeight &&
    a.fps === b.fps &&
    a.encoder === b.encoder &&
    a.crf === b.crf &&
    a.encodingPreset === b.encodingPreset &&
    a.audioBitrateKbps === b.audioBitrateKbps &&
    Math.abs(a.audioCrossfadeSecs - b.audioCrossfadeSecs) < 0.01
  );
}
