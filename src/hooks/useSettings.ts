import { useCallback, useEffect, useState } from "react";
import type {
  AppSettings,
  DurationMode,
  QualityPreset,
  TransitionDuration,
  TransitionType,
} from "../types/media";

const STORAGE_KEY = "clipfuse.settings.v1";

export const DEFAULT_SETTINGS: AppSettings = {
  durationMode: "loopVideos",
  transition: "fade",
  transitionDuration: 1,
  quality: "standard1080p",
  normalizeAudio: true,
  generateChapters: true,
  darkMode: false,
};

const VALID_DURATION_MODES: DurationMode[] = ["loopVideos", "cutMusic"];
const VALID_TRANSITIONS: TransitionType[] = ["fade", "fadeBlack", "slide", "none"];
const VALID_TRANSITION_DURATIONS: TransitionDuration[] = [0.5, 1, 1.5];
const VALID_QUALITIES: QualityPreset[] = ["standard1080p", "high1080p", "fast720p"];

function loadSettings(): AppSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return DEFAULT_SETTINGS;
    }

    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      durationMode: VALID_DURATION_MODES.includes(parsed.durationMode as DurationMode)
        ? (parsed.durationMode as DurationMode)
        : DEFAULT_SETTINGS.durationMode,
      transition: VALID_TRANSITIONS.includes(parsed.transition as TransitionType)
        ? (parsed.transition as TransitionType)
        : DEFAULT_SETTINGS.transition,
      transitionDuration: VALID_TRANSITION_DURATIONS.includes(
        parsed.transitionDuration as TransitionDuration
      )
        ? (parsed.transitionDuration as TransitionDuration)
        : DEFAULT_SETTINGS.transitionDuration,
      quality: VALID_QUALITIES.includes(parsed.quality as QualityPreset)
        ? (parsed.quality as QualityPreset)
        : DEFAULT_SETTINGS.quality,
      normalizeAudio:
        typeof parsed.normalizeAudio === "boolean"
          ? parsed.normalizeAudio
          : DEFAULT_SETTINGS.normalizeAudio,
      generateChapters:
        typeof parsed.generateChapters === "boolean"
          ? parsed.generateChapters
          : DEFAULT_SETTINGS.generateChapters,
      darkMode:
        typeof parsed.darkMode === "boolean" ? parsed.darkMode : DEFAULT_SETTINGS.darkMode,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function useSettings() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());

  useEffect(() => {
    document.documentElement.classList.toggle("dark", settings.darkMode);
  }, [settings.darkMode]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota or privacy-mode errors gracefully
    }
  }, [settings]);

  const updateSetting = useCallback(
    <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
      setSettings((prev) => ({ ...prev, [key]: value }));
    },
    []
  );

  const toggleDarkMode = useCallback(() => {
    setSettings((prev) => ({ ...prev, darkMode: !prev.darkMode }));
  }, []);

  return { settings, updateSetting, toggleDarkMode };
}
