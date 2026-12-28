import type { AudioItem, TransitionType, VideoItem } from "../types/media";

const AUDIO_CROSSFADE_SECS = 2.0;

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return "00:00";
  }

  const total = Math.floor(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  return `${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function formatEtaSpanish(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds) || seconds < 0) {
    return "Calculando tiempo restante...";
  }

  if (seconds < 5) {
    return "Menos de 5 segundos";
  }

  const rounded = Math.ceil(seconds);
  if (rounded < 60) {
    return `~${rounded} s`;
  }

  const totalMinutes = Math.floor(rounded / 60);
  const remainingSecs = rounded % 60;
  if (totalMinutes < 60) {
    return remainingSecs > 0
      ? `~${totalMinutes} min ${remainingSecs} s`
      : `~${totalMinutes} min`;
  }

  const hours = Math.floor(totalMinutes / 60);
  const remainingMinutes = totalMinutes % 60;
  return remainingMinutes > 0
    ? `~${hours} h ${remainingMinutes} min`
    : `~${hours} h`;
}

export function stripFileExtension(fileName: string): string {
  const trimmed = fileName.trim();
  const lastDot = trimmed.lastIndexOf(".");
  if (lastDot <= 0) {
    return trimmed;
  }
  return trimmed.slice(0, lastDot);
}

export function getFileNameFromPath(path: string): string {
  const parts = path.split(/[/\\]/);
  return parts[parts.length - 1] || path;
}

function clampVideoTransition(
  requested: number,
  transition: TransitionType,
  prevDur: number,
  nextDur: number
): number {
  if (transition === "none") {
    return 0;
  }
  const d = Math.min(Math.max(requested, 0), 5, prevDur * 0.45, nextDur * 0.45);
  return d < 0.1 ? 0 : d;
}

export function computeTotalVideoDuration(
  videos: VideoItem[],
  transition: TransitionType,
  transitionDuration: number
): number {
  if (videos.length === 0) {
    return 0;
  }

  let total = videos[0].durationSecs;
  for (let i = 1; i < videos.length; i += 1) {
    const overlap = clampVideoTransition(
      transitionDuration,
      transition,
      videos[i - 1].durationSecs,
      videos[i].durationSecs
    );
    total = Math.max(0, total - overlap) + videos[i].durationSecs;
  }
  return total;
}

export function computeTotalAudioDuration(
  audios: AudioItem[],
  crossfadeSecs = AUDIO_CROSSFADE_SECS
): number {
  if (audios.length === 0) {
    return 0;
  }

  const baseCrossfade = Number.isFinite(crossfadeSecs)
    ? Math.min(6, Math.max(0, crossfadeSecs))
    : AUDIO_CROSSFADE_SECS;

  let total = audios[0].durationSecs;
  for (let j = 1; j < audios.length; j += 1) {
    const overlap =
      baseCrossfade < 0.1
        ? 0
        : Math.min(
            baseCrossfade,
            audios[j - 1].durationSecs * 0.4,
            audios[j].durationSecs * 0.4
          );
    const effective = overlap < 0.1 ? 0 : overlap;
    total = Math.max(0, total - effective) + audios[j].durationSecs;
  }
  return total;
}
