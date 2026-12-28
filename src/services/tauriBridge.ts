import { convertFileSrc, invoke, isTauri } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { getCurrentWebview, type DragDropEvent } from "@tauri-apps/api/webview";
import { open, save } from "@tauri-apps/plugin-dialog";
import { openUrl, revealItemInDir } from "@tauri-apps/plugin-opener";
import type {
  AppBuildInfo,
  BatchInspectResult,
  DownloadedUpdate,
  DroppedMediaPaths,
  ExportProgressEvent,
  ExportRequest,
  ExportResult,
  UpdateCheckResult,
  UpdateDownloadProgress,
} from "../types/media";

const VIDEO_DIALOG_EXTENSIONS = ["mp4", "mov", "mkv", "webm", "avi", "m4v"];
const AUDIO_DIALOG_EXTENSIONS = ["mp3", "wav", "m4a", "aac", "flac", "ogg", "opus"];

export function isTauriRuntime(): boolean {
  return isTauri();
}

export function toAssetUrl(filePath: string | null | undefined): string | null {
  if (!filePath) {
    return null;
  }
  return convertFileSrc(filePath);
}

export async function pickVideoFiles(
  title: string,
  filterName: string
): Promise<string[]> {
  const result = await open({
    title,
    multiple: true,
    filters: [{ name: filterName, extensions: VIDEO_DIALOG_EXTENSIONS }],
  });

  if (!result) {
    return [];
  }
  return Array.isArray(result) ? result : [result];
}

export async function pickVideoFolder(title: string): Promise<string | null> {
  const result = await open({
    title,
    directory: true,
    multiple: false,
  });

  if (!result || Array.isArray(result)) {
    return null;
  }
  return result;
}

export async function pickAudioFiles(
  title: string,
  filterName: string
): Promise<string[]> {
  const result = await open({
    title,
    multiple: true,
    filters: [{ name: filterName, extensions: AUDIO_DIALOG_EXTENSIONS }],
  });

  if (!result) {
    return [];
  }
  return Array.isArray(result) ? result : [result];
}

export async function pickOutputFilePath(
  title: string,
  filterName: string,
  defaultName: string
): Promise<string | null> {
  const result = await save({
    title,
    defaultPath: defaultName,
    filters: [{ name: filterName, extensions: ["mp4"] }],
  });

  if (!result) {
    return null;
  }

  return result.toLowerCase().endsWith(".mp4") ? result : `${result}.mp4`;
}

export async function inspectVideos(paths: string[]): Promise<BatchInspectResult> {
  return invoke<BatchInspectResult>("inspect_videos", { paths });
}

export async function inspectAudios(paths: string[]): Promise<BatchInspectResult> {
  return invoke<BatchInspectResult>("inspect_audios", { paths });
}

export async function scanMediaFolder(
  folderPath: string,
  kind: "video" | "audio"
): Promise<string[]> {
  return invoke<string[]>("scan_media_folder", { folderPath, kind });
}

export async function resolveDroppedPaths(
  paths: string[],
  preferredKind: "video" | "audio" | null
): Promise<DroppedMediaPaths> {
  return invoke<DroppedMediaPaths>("resolve_dropped_paths", { paths, preferredKind });
}

export async function warmUpEncoder(): Promise<string> {
  return invoke<string>("detect_encoder");
}

export async function startExport(request: ExportRequest): Promise<ExportResult> {
  return invoke<ExportResult>("export_video", { request });
}

export async function cancelExport(): Promise<boolean> {
  return invoke<boolean>("cancel_export");
}

export async function revealInExplorer(filePath: string): Promise<void> {
  await revealItemInDir(filePath);
}

export async function openExternalUrl(url: string): Promise<void> {
  if (isTauriRuntime()) {
    await openUrl(url);
  } else {
    window.open(url, "_blank", "noopener,noreferrer");
  }
}

export async function getAppInfo(): Promise<AppBuildInfo> {
  return invoke<AppBuildInfo>("get_app_info");
}

export async function checkForUpdates(): Promise<UpdateCheckResult> {
  return invoke<UpdateCheckResult>("check_for_updates");
}

export async function downloadAndPrepareUpdate(
  assetUrl: string,
  assetName: string,
  emitProgress: boolean
): Promise<DownloadedUpdate> {
  return invoke<DownloadedUpdate>("download_and_prepare_update", {
    assetUrl,
    assetName,
    emitProgress,
  });
}

export async function installDownloadedUpdate(filePath: string): Promise<void> {
  await invoke("install_downloaded_update", { filePath });
}

export async function listenExportProgress(
  handler: (event: ExportProgressEvent) => void
): Promise<UnlistenFn> {
  return listen<ExportProgressEvent>("export-progress", (event) => {
    handler(event.payload);
  });
}

export async function listenUpdateDownloadProgress(
  handler: (event: UpdateDownloadProgress) => void
): Promise<UnlistenFn> {
  return listen<UpdateDownloadProgress>("update-download-progress", (event) => {
    handler(event.payload);
  });
}

export async function listenDragDrop(
  handler: (event: DragDropEvent) => void
): Promise<UnlistenFn> {
  return getCurrentWebview().onDragDropEvent((event) => {
    handler(event.payload);
  });
}
