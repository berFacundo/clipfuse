import { convertFileSrc, invoke, isTauri } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { getCurrentWebview, type DragDropEvent } from "@tauri-apps/api/webview";
import { open, save } from "@tauri-apps/plugin-dialog";
import { revealItemInDir } from "@tauri-apps/plugin-opener";
import type {
  BatchInspectResult,
  DroppedMediaPaths,
  ExportProgressEvent,
  ExportRequest,
  ExportResult,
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

export async function pickVideoFiles(): Promise<string[]> {
  const result = await open({
    title: "Seleccionar videos",
    multiple: true,
    filters: [{ name: "Videos", extensions: VIDEO_DIALOG_EXTENSIONS }],
  });

  if (!result) {
    return [];
  }
  return Array.isArray(result) ? result : [result];
}

export async function pickVideoFolder(): Promise<string | null> {
  const result = await open({
    title: "Seleccionar carpeta con videos",
    directory: true,
    multiple: false,
  });

  if (!result || Array.isArray(result)) {
    return null;
  }
  return result;
}

export async function pickAudioFiles(): Promise<string[]> {
  const result = await open({
    title: "Seleccionar canciones",
    multiple: true,
    filters: [{ name: "Canciones", extensions: AUDIO_DIALOG_EXTENSIONS }],
  });

  if (!result) {
    return [];
  }
  return Array.isArray(result) ? result : [result];
}

export async function pickOutputFilePath(defaultName = "ClipFuse_video.mp4"): Promise<string | null> {
  const result = await save({
    title: "Guardar video final",
    defaultPath: defaultName,
    filters: [{ name: "Video MP4", extensions: ["mp4"] }],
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

export async function listenExportProgress(
  handler: (event: ExportProgressEvent) => void
): Promise<UnlistenFn> {
  return listen<ExportProgressEvent>("export-progress", (event) => {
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
