import { useCallback, useEffect, useState } from "react";
import {
  BUILT_IN_PROFILES,
  DEFAULT_PROFILE_CONFIG,
  RESOLUTION_DIMENSIONS,
  qualityPresetToAdvanced,
} from "../constants/profiles";
import type { LanguageId } from "../i18n";
import type {
  AppSettings,
  AudioBitrateKbps,
  DurationMode,
  EncoderPreference,
  EncodingPreset,
  QualityPreset,
  RenderProfileConfig,
  ResolutionPreset,
  StartupBehavior,
  ThemeId,
  TransitionDuration,
  TransitionType,
  VideoFps,
} from "../types/media";

const STORAGE_KEY_V2 = "clipfuse.settings.v2";
const LEGACY_STORAGE_KEY_V1 = "clipfuse.settings.v1";

export const DEFAULT_SETTINGS: AppSettings = {
  ...DEFAULT_PROFILE_CONFIG,
  language: "es",
  theme: "light",
  advancedMode: false,
  startupBehavior: "resume",
  autoDownloadUpdates: true,
  activeProfileId: BUILT_IN_PROFILES[0].id,
};

const VALID_LANGUAGES: LanguageId[] = ["es", "en"];
const VALID_THEMES: ThemeId[] = ["light", "dark"];
const VALID_STARTUP: StartupBehavior[] = ["resume", "fresh"];
const VALID_DURATION_MODES: DurationMode[] = ["loopVideos", "cutMusic"];
const VALID_TRANSITIONS: TransitionType[] = ["fade", "fadeBlack", "slide", "none"];
const VALID_TRANSITION_DURATIONS: TransitionDuration[] = [0.5, 1, 1.5];
const VALID_QUALITIES: QualityPreset[] = ["standard1080p", "high1080p", "fast720p"];
const VALID_RESOLUTIONS: ResolutionPreset[] = ["720p", "1080p", "1440p", "4k", "custom"];
const VALID_FPS: VideoFps[] = [24, 30, 60];
const VALID_ENCODERS: EncoderPreference[] = [
  "auto",
  "libx264",
  "h264_nvenc",
  "h264_qsv",
  "h264_amf",
];
const VALID_PRESETS: EncodingPreset[] = [
  "ultrafast",
  "veryfast",
  "fast",
  "medium",
  "slow",
];
const VALID_AUDIO_BITRATES: AudioBitrateKbps[] = [128, 192, 256, 320];

export function sanitizeProfileConfig(
  raw: Partial<RenderProfileConfig> | null | undefined
): RenderProfileConfig {
  const parsed = raw ?? {};
  const quality = VALID_QUALITIES.includes(parsed.quality as QualityPreset)
    ? (parsed.quality as QualityPreset)
    : DEFAULT_PROFILE_CONFIG.quality;
  const fallbackAdv = qualityPresetToAdvanced(quality);

  const resolutionPreset = VALID_RESOLUTIONS.includes(
    parsed.resolutionPreset as ResolutionPreset
  )
    ? (parsed.resolutionPreset as ResolutionPreset)
    : fallbackAdv.resolutionPreset;

  const fallbackDims =
    resolutionPreset === "custom"
      ? { width: fallbackAdv.customWidth, height: fallbackAdv.customHeight }
      : RESOLUTION_DIMENSIONS[resolutionPreset];

  const customWidth =
    typeof parsed.customWidth === "number" && Number.isFinite(parsed.customWidth)
      ? Math.min(7680, Math.max(256, Math.round(parsed.customWidth)))
      : fallbackDims.width;

  const customHeight =
    typeof parsed.customHeight === "number" && Number.isFinite(parsed.customHeight)
      ? Math.min(7680, Math.max(256, Math.round(parsed.customHeight)))
      : fallbackDims.height;

  const crf =
    typeof parsed.crf === "number" && Number.isFinite(parsed.crf)
      ? Math.min(35, Math.max(14, Math.round(parsed.crf)))
      : fallbackAdv.crf;

  const audioCrossfadeSecs =
    typeof parsed.audioCrossfadeSecs === "number" &&
    Number.isFinite(parsed.audioCrossfadeSecs)
      ? Math.min(6, Math.max(0, parsed.audioCrossfadeSecs))
      : DEFAULT_PROFILE_CONFIG.audioCrossfadeSecs;

  return {
    durationMode: VALID_DURATION_MODES.includes(parsed.durationMode as DurationMode)
      ? (parsed.durationMode as DurationMode)
      : DEFAULT_PROFILE_CONFIG.durationMode,
    transition: VALID_TRANSITIONS.includes(parsed.transition as TransitionType)
      ? (parsed.transition as TransitionType)
      : DEFAULT_PROFILE_CONFIG.transition,
    transitionDuration: VALID_TRANSITION_DURATIONS.includes(
      parsed.transitionDuration as TransitionDuration
    )
      ? (parsed.transitionDuration as TransitionDuration)
      : DEFAULT_PROFILE_CONFIG.transitionDuration,
    quality,
    normalizeAudio:
      typeof parsed.normalizeAudio === "boolean"
        ? parsed.normalizeAudio
        : DEFAULT_PROFILE_CONFIG.normalizeAudio,
    generateChapters:
      typeof parsed.generateChapters === "boolean"
        ? parsed.generateChapters
        : DEFAULT_PROFILE_CONFIG.generateChapters,
    resolutionPreset,
    customWidth,
    customHeight,
    fps: VALID_FPS.includes(parsed.fps as VideoFps)
      ? (parsed.fps as VideoFps)
      : DEFAULT_PROFILE_CONFIG.fps,
    encoder: VALID_ENCODERS.includes(parsed.encoder as EncoderPreference)
      ? (parsed.encoder as EncoderPreference)
      : DEFAULT_PROFILE_CONFIG.encoder,
    crf,
    encodingPreset: VALID_PRESETS.includes(parsed.encodingPreset as EncodingPreset)
      ? (parsed.encodingPreset as EncodingPreset)
      : fallbackAdv.encodingPreset,
    audioBitrateKbps: VALID_AUDIO_BITRATES.includes(
      parsed.audioBitrateKbps as AudioBitrateKbps
    )
      ? (parsed.audioBitrateKbps as AudioBitrateKbps)
      : fallbackAdv.audioBitrateKbps,
    audioCrossfadeSecs,
  };
}

function loadSettings(): AppSettings {
  try {
    const rawV2 = window.localStorage.getItem(STORAGE_KEY_V2);
    const rawV1 = rawV2 ? null : window.localStorage.getItem(LEGACY_STORAGE_KEY_V1);
    const raw = rawV2 ?? rawV1;
    if (!raw) {
      return DEFAULT_SETTINGS;
    }

    const parsed = JSON.parse(raw) as Partial<AppSettings> & { darkMode?: boolean };
    const profileConfig = sanitizeProfileConfig(parsed);

    let theme: ThemeId = DEFAULT_SETTINGS.theme;
    if (VALID_THEMES.includes(parsed.theme as ThemeId)) {
      theme = parsed.theme as ThemeId;
    } else if (typeof parsed.darkMode === "boolean") {
      theme = parsed.darkMode ? "dark" : "light";
    }

    const language: LanguageId = VALID_LANGUAGES.includes(parsed.language as LanguageId)
      ? (parsed.language as LanguageId)
      : DEFAULT_SETTINGS.language;

    return {
      ...profileConfig,
      language,
      theme,
      advancedMode:
        typeof parsed.advancedMode === "boolean"
          ? parsed.advancedMode
          : DEFAULT_SETTINGS.advancedMode,
      startupBehavior: VALID_STARTUP.includes(parsed.startupBehavior as StartupBehavior)
        ? (parsed.startupBehavior as StartupBehavior)
        : DEFAULT_SETTINGS.startupBehavior,
      autoDownloadUpdates:
        typeof parsed.autoDownloadUpdates === "boolean"
          ? parsed.autoDownloadUpdates
          : DEFAULT_SETTINGS.autoDownloadUpdates,
      activeProfileId:
        typeof parsed.activeProfileId === "string" || parsed.activeProfileId === null
          ? parsed.activeProfileId
          : DEFAULT_SETTINGS.activeProfileId,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function useSettings() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());

  useEffect(() => {
    document.documentElement.classList.toggle("dark", settings.theme === "dark");
  }, [settings.theme]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_V2, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [settings]);

  const updateSetting = useCallback(
    <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
      setSettings((prev) => {
        if (key === "resolutionPreset" && value !== "custom") {
          const dims = RESOLUTION_DIMENSIONS[value as Exclude<ResolutionPreset, "custom">];
          return {
            ...prev,
            resolutionPreset: value as ResolutionPreset,
            customWidth: dims.width,
            customHeight: dims.height,
          };
        }
        return { ...prev, [key]: value };
      });
    },
    []
  );

  const selectSimpleQuality = useCallback((quality: QualityPreset) => {
    const adv = qualityPresetToAdvanced(quality);
    setSettings((prev) => ({
      ...prev,
      quality,
      resolutionPreset: adv.resolutionPreset,
      customWidth: adv.customWidth,
      customHeight: adv.customHeight,
      crf: adv.crf,
      encodingPreset: adv.encodingPreset,
      audioBitrateKbps: adv.audioBitrateKbps,
    }));
  }, []);

  const applyProfileConfig = useCallback(
    (profileId: string, config: RenderProfileConfig) => {
      setSettings((prev) => ({
        ...prev,
        ...sanitizeProfileConfig(config),
        activeProfileId: profileId,
      }));
    },
    []
  );

  const resetGeneralSettings = useCallback(() => {
    setSettings((prev) => ({
      ...prev,
      language: DEFAULT_SETTINGS.language,
      startupBehavior: DEFAULT_SETTINGS.startupBehavior,
    }));
  }, []);

  const resetAppearanceSettings = useCallback(() => {
    setSettings((prev) => ({
      ...prev,
      theme: DEFAULT_SETTINGS.theme,
    }));
  }, []);

  const resetRenderingSettings = useCallback(() => {
    setSettings((prev) => ({
      ...prev,
      advancedMode: DEFAULT_SETTINGS.advancedMode,
    }));
  }, []);

  return {
    settings,
    updateSetting,
    selectSimpleQuality,
    applyProfileConfig,
    resetGeneralSettings,
    resetAppearanceSettings,
    resetRenderingSettings,
  };
}
