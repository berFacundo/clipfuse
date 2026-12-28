import { useCallback, useEffect, useMemo, useState } from "react";
import { BUILT_IN_PROFILES } from "../constants/profiles";
import type { RenderProfile, RenderProfileConfig } from "../types/media";
import { sanitizeProfileConfig } from "./useSettings";

const PROFILES_STORAGE_KEY = "clipfuse.profiles.v1";

function loadCustomProfiles(): RenderProfile[] {
  try {
    const raw = window.localStorage.getItem(PROFILES_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    const result: RenderProfile[] = [];
    for (const entry of parsed) {
      if (
        entry &&
        typeof entry.id === "string" &&
        typeof entry.name === "string" &&
        entry.name.trim().length > 0
      ) {
        result.push({
          id: entry.id,
          name: entry.name.trim(),
          builtIn: false,
          config: sanitizeProfileConfig(entry.config),
        });
      }
    }
    return result;
  } catch {
    return [];
  }
}

function makeProfileId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `custom-${crypto.randomUUID()}`;
  }
  return `custom-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function useProfiles() {
  const [customProfiles, setCustomProfiles] = useState<RenderProfile[]>(() =>
    loadCustomProfiles()
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(PROFILES_STORAGE_KEY, JSON.stringify(customProfiles));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [customProfiles]);

  const profiles = useMemo(
    () => [...BUILT_IN_PROFILES, ...customProfiles],
    [customProfiles]
  );

  const saveNewProfile = useCallback(
    (name: string, config: RenderProfileConfig): RenderProfile | null => {
      const cleaned = name.trim();
      if (!cleaned) {
        return null;
      }
      const created: RenderProfile = {
        id: makeProfileId(),
        name: cleaned,
        builtIn: false,
        config: sanitizeProfileConfig(config),
      };
      setCustomProfiles((prev) => [...prev, created]);
      return created;
    },
    []
  );

  const updateCustomProfile = useCallback(
    (id: string, config: RenderProfileConfig) => {
      setCustomProfiles((prev) =>
        prev.map((profile) =>
          profile.id === id && !profile.builtIn
            ? { ...profile, config: sanitizeProfileConfig(config) }
            : profile
        )
      );
    },
    []
  );

  const deleteCustomProfile = useCallback((id: string) => {
    setCustomProfiles((prev) => prev.filter((p) => p.id !== id || p.builtIn));
  }, []);

  return {
    profiles,
    customProfiles,
    saveNewProfile,
    updateCustomProfile,
    deleteCustomProfile,
  };
}
