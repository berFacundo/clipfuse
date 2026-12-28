const SESSION_STORAGE_KEY = "clipfuse.session.v1";

export interface SavedSession {
  videoPaths: string[];
  audioPaths: string[];
}

export function loadSavedSession(): SavedSession {
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) {
      return { videoPaths: [], audioPaths: [] };
    }
    const parsed = JSON.parse(raw) as Partial<SavedSession>;
    return {
      videoPaths: Array.isArray(parsed.videoPaths)
        ? parsed.videoPaths.filter((p): p is string => typeof p === "string" && p.length > 0)
        : [],
      audioPaths: Array.isArray(parsed.audioPaths)
        ? parsed.audioPaths.filter((p): p is string => typeof p === "string" && p.length > 0)
        : [],
    };
  } catch {
    return { videoPaths: [], audioPaths: [] };
  }
}

export function saveSession(videoPaths: string[], audioPaths: string[]): void {
  try {
    window.localStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({ videoPaths, audioPaths })
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function clearSavedSession(): void {
  try {
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
