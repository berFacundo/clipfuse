import { Check, Clapperboard, SlidersHorizontal } from "lucide-react";
import type {
  AppSettings,
  DurationMode,
  QualityPreset,
  TransitionDuration,
  TransitionType,
} from "../types/media";
import { formatDuration } from "../utils/format";

interface SettingsPanelProps {
  settings: AppSettings;
  videoCount: number;
  audioCount: number;
  totalVideoSecs: number;
  totalAudioSecs: number;
  isLoadingMedia: boolean;
  isExporting: boolean;
  onUpdateSetting: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
  onExport: () => void;
}

const DURATION_MODE_OPTIONS: { value: DurationMode; label: string }[] = [
  {
    value: "loopVideos",
    label: "Repetir videos en bucle hasta terminar la música",
  },
  {
    value: "cutMusic",
    label: "Cortar música con bajada suave al terminar los videos",
  },
];

const TRANSITION_OPTIONS: { value: TransitionType; label: string }[] = [
  { value: "fade", label: "Fundido suave" },
  { value: "fadeBlack", label: "Fundido a negro" },
  { value: "slide", label: "Deslizar" },
  { value: "none", label: "Sin transición" },
];

const TRANSITION_DURATION_OPTIONS: { value: TransitionDuration; label: string }[] = [
  { value: 0.5, label: "0.5s" },
  { value: 1, label: "1s" },
  { value: 1.5, label: "1.5s" },
];

const QUALITY_OPTIONS: { value: QualityPreset; label: string; hint: string }[] = [
  { value: "standard1080p", label: "1080p Estándar", hint: "Equilibrio ideal para YouTube" },
  { value: "high1080p", label: "1080p Alta", hint: "Máxima nitidez de imagen" },
  { value: "fast720p", label: "720p Rápido", hint: "Archivo más liviano y rápido" },
];

interface ToggleRowProps {
  label: string;
  checked: boolean;
  onToggle: () => void;
}

function ToggleRow({ label, checked, onToggle }: ToggleRowProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onToggle}
      className="flex min-h-[46px] w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left transition-colors hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800/70 dark:hover:border-slate-600"
    >
      <span className="text-sm font-medium leading-snug text-slate-800 dark:text-slate-100">
        {label}
      </span>
      <span
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
          checked ? "bg-indigo-600 dark:bg-indigo-500" : "bg-slate-300 dark:bg-slate-600"
        }`}
        aria-hidden="true"
      >
        <span
          className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
            checked ? "translate-x-5" : "translate-x-0.5"
          }`}
        />
      </span>
    </button>
  );
}

export function SettingsPanel({
  settings,
  videoCount,
  audioCount,
  totalVideoSecs,
  totalAudioSecs,
  isLoadingMedia,
  isExporting,
  onUpdateSetting,
  onExport,
}: SettingsPanelProps) {
  const canExport = videoCount > 0 && audioCount > 0 && !isLoadingMedia && !isExporting;
  const disabledReason = (() => {
    if (isLoadingMedia) {
      return "Esperá un momento mientras se cargan los archivos...";
    }
    if (videoCount === 0 && audioCount === 0) {
      return "Agregá videos y al menos una canción para exportar.";
    }
    if (videoCount === 0) {
      return "Agregá al menos un video para poder exportar.";
    }
    if (audioCount === 0) {
      return "Agregá al menos una canción para poder exportar.";
    }
    return null;
  })();

  const durationHint = (() => {
    if (videoCount === 0 || audioCount === 0) {
      return null;
    }
    if (settings.durationMode === "loopVideos" && totalVideoSecs < totalAudioSecs) {
      return "Los videos se repetirán automáticamente hasta cubrir toda la música.";
    }
    if (settings.durationMode === "cutMusic" && totalAudioSecs > totalVideoSecs) {
      return "La música bajará suavemente al finalizar el último video.";
    }
    return null;
  })();

  const transitionsDisabled = settings.transition === "none";

  return (
    <aside
      aria-label="Opciones y exportación"
      className="flex min-h-0 flex-col rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex shrink-0 items-center gap-2.5 border-b border-slate-200 px-4 py-3.5 dark:border-slate-800">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
          <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
        </div>
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
          Opciones
        </h2>
      </div>

      <div className="custom-scrollbar min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-4">
        {/* Duration comparison */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-700 dark:bg-slate-800/60">
          <div className="flex items-center justify-between gap-2 text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            <span>Videos: {formatDuration(totalVideoSecs)}</span>
            <span className="text-slate-400 dark:text-slate-500" aria-hidden="true">
              |
            </span>
            <span>Música: {formatDuration(totalAudioSecs)}</span>
          </div>
          {durationHint && (
            <p className="mt-2 text-sm leading-snug text-slate-600 dark:text-slate-300">
              {durationHint}
            </p>
          )}
        </div>

        {/* Duration mode */}
        <div className="space-y-2">
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Duración del video final
          </p>
          <div role="radiogroup" aria-label="Duración del video final" className="space-y-2">
            {DURATION_MODE_OPTIONS.map((opt) => {
              const selected = settings.durationMode === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => onUpdateSetting("durationMode", opt.value)}
                  className={`flex min-h-[46px] w-full cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-sm font-medium leading-snug transition-colors ${
                    selected
                      ? "border-indigo-500 bg-indigo-50 text-indigo-950 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-100"
                      : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-200 dark:hover:border-slate-600"
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                      selected
                        ? "border-indigo-600 bg-indigo-600 text-white dark:border-indigo-400 dark:bg-indigo-500"
                        : "border-slate-400 dark:border-slate-500"
                    }`}
                    aria-hidden="true"
                  >
                    {selected && <Check className="h-3 w-3 stroke-[3]" />}
                  </span>
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Transition type */}
        <div className="space-y-2">
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Transición entre videos
          </p>
          <div className="grid grid-cols-2 gap-2">
            {TRANSITION_OPTIONS.map((opt) => {
              const selected = settings.transition === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onUpdateSetting("transition", opt.value)}
                  className={`min-h-[44px] cursor-pointer rounded-xl border px-3 py-2 text-sm font-medium leading-tight transition-colors ${
                    selected
                      ? "border-indigo-500 bg-indigo-50 font-semibold text-indigo-950 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-100"
                      : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-200 dark:hover:border-slate-600"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Transition duration */}
        <div className={`space-y-2 transition-opacity ${transitionsDisabled ? "opacity-50" : ""}`}>
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Duración de la transición
          </p>
          <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            {TRANSITION_DURATION_OPTIONS.map((opt) => {
              const selected = settings.transitionDuration === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  disabled={transitionsDisabled}
                  aria-pressed={selected}
                  onClick={() => onUpdateSetting("transitionDuration", opt.value)}
                  className={`h-10 rounded-lg text-sm font-semibold tabular-nums transition-colors ${
                    transitionsDisabled ? "cursor-not-allowed" : "cursor-pointer"
                  } ${
                    selected
                      ? "bg-white text-indigo-700 shadow-xs dark:bg-slate-900 dark:text-indigo-300"
                      : "text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Quality */}
        <div className="space-y-2">
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Calidad del video
          </p>
          <div className="space-y-2">
            {QUALITY_OPTIONS.map((opt) => {
              const selected = settings.quality === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onUpdateSetting("quality", opt.value)}
                  className={`flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-left transition-colors ${
                    selected
                      ? "border-indigo-500 bg-indigo-50 dark:border-indigo-400 dark:bg-indigo-950/60"
                      : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/50 dark:hover:border-slate-600"
                  }`}
                >
                  <div>
                    <p
                      className={`text-sm font-semibold ${
                        selected
                          ? "text-indigo-950 dark:text-indigo-100"
                          : "text-slate-800 dark:text-slate-100"
                      }`}
                    >
                      {opt.label}
                    </p>
                    <p className="text-sm text-slate-600 dark:text-slate-300">{opt.hint}</p>
                  </div>
                  {selected && (
                    <Check
                      className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-300"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Toggles */}
        <div className="space-y-2">
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Ajustes extra
          </p>
          <ToggleRow
            label="Igualar volumen y unir canciones suavemente"
            checked={settings.normalizeAudio}
            onToggle={() => onUpdateSetting("normalizeAudio", !settings.normalizeAudio)}
          />
          <ToggleRow
            label="Crear archivo de capítulos para YouTube (.txt)"
            checked={settings.generateChapters}
            onToggle={() => onUpdateSetting("generateChapters", !settings.generateChapters)}
          />
        </div>
      </div>

      {/* Primary export button */}
      <div className="shrink-0 border-t border-slate-200 p-4 dark:border-slate-800">
        <button
          type="button"
          onClick={onExport}
          disabled={!canExport}
          className={`inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl px-5 text-base font-bold transition-all ${
            canExport
              ? "cursor-pointer bg-indigo-600 text-white shadow-sm hover:bg-indigo-700 active:scale-[0.99] dark:bg-indigo-500 dark:hover:bg-indigo-600"
              : "cursor-not-allowed bg-slate-200 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
          }`}
        >
          <Clapperboard className="h-5 w-5" aria-hidden="true" />
          <span>Exportar video</span>
        </button>

        {disabledReason && (
          <p className="mt-2.5 text-center text-sm leading-snug text-slate-600 dark:text-slate-300">
            {disabledReason}
          </p>
        )}
      </div>
    </aside>
  );
}
