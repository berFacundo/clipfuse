import type { TranslationDictionary } from "./es";

export function translateBackendError(
  raw: unknown,
  t: TranslationDictionary,
  fallback: string
): string {
  const text =
    typeof raw === "string"
      ? raw.trim()
      : raw instanceof Error
        ? raw.message.trim()
        : "";

  if (!text) {
    return fallback;
  }

  const sepIdx = text.indexOf("::");
  const code = sepIdx >= 0 ? text.slice(0, sepIdx) : text;
  const arg = sepIdx >= 0 ? text.slice(sepIdx + 2) : "";

  switch (code) {
    case "ERR_EXPORT_IN_PROGRESS":
      return t.errors.exportInProgress;
    case "ERR_SIDECAR_MISSING":
      return t.errors.sidecarMissing;
    case "ERR_VIDEO_NOT_FOUND":
      return t.errors.videoNotFound(arg);
    case "ERR_AUDIO_NOT_FOUND":
      return t.errors.audioNotFound(arg);
    case "ERR_FILE_CORRUPT":
    case "ERR_THUMB_CACHE_FAILED":
      return arg ? t.errors.fileCorrupt(arg) : fallback;
    case "ERR_NO_VIDEO_STREAM":
      return t.errors.noVideoStream(arg);
    case "ERR_NO_AUDIO_STREAM":
      return t.errors.noAudioStream(arg);
    case "ERR_INVALID_DURATION":
      return t.errors.invalidDuration(arg);
    case "ERR_NO_VIDEOS":
      return t.errors.noVideos;
    case "ERR_NO_AUDIOS":
      return t.errors.noAudios;
    case "ERR_FOLDER_OPEN_FAILED":
      return t.errors.folderOpenFailed;
    case "ERR_EXPORT_FAILED":
      return t.errors.exportFailed;
    case "ERR_CHAPTERS_WRITE_FAILED":
      return t.errors.chaptersWriteFailed;
    case "ERR_PROCESS_INTERRUPTED":
      return t.errors.processInterrupted;
    case "ERR_UPDATE_DOWNLOAD_FAILED":
    case "ERR_UPDATE_CLIENT_FAILED":
    case "ERR_UPDATE_DIR_FAILED":
      return t.errors.updateDownloadFailed;
    case "ERR_UPDATE_INSTALL_FAILED":
      return t.errors.updateInstallFailed;
    case "ERR_UPDATE_INVALID_URL":
    case "ERR_UPDATE_INVALID_FILE":
      return t.errors.updateInvalidSource;
    default:
      return text;
  }
}
