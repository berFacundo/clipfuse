import { Check, Clapperboard, SlidersHorizontal } from "lucide-react";
import { RESOLUTION_DIMENSIONS, extractProfileConfig } from "../constants/profiles";
import { useTranslation, type TranslationDictionary } from "../i18n";
import type {
  AppSettings,
  AudioBitrateKbps,
  DurationMode,
  EncoderPreference,
  EncodingPreset,
  QualityPreset,
  RenderProfile,
  ResolutionPreset,
  TransitionDuration,
  TransitionType,
  VideoFps,
} from "../types/media";
import { formatDuration } from "../utils/format";
import { ProfilesDropdown } from "./ProfilesDropdown";

interface SettingsPanelProps {
  settings: AppSettings;
  profiles: RenderProfile[];
  videoCount: number;
  audioCount: number;
  totalVideoSecs: number;
  totalAudioSecs: number;
  isLoadingMedia: boolean;
  isExporting: boolean;
  onUpdateSetting: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
  onSelectSimpleQuality: (quality: QualityPreset) => void;
  onSelectProfile: (profile: RenderProfile) => void;
  onSaveNewProfile: (name: string) => void;
  onUpdateCustomProfile: (id: string) => void;
  onDeleteProfile: (id: string) => void;
  onExport: () => void;
}

const TRANSITION_DURATION_OPTIONS: { value: TransitionDuration; label: string }[] = [
  { value: 0.5, label: "0.5s" },
  { value: 1, label: "1s" },
  { value: 1.5, label: "1.5s" },
];

const FPS_OPTIONS: VideoFps[] = [24, 30, 60];
const AUDIO_BITRATE_OPTIONS: AudioBitrateKbps[] = [128, 192, 256, 320];
const AUDIO_CROSSFADE_OPTIONS = [0, 1, 2, 3, 4];

const CARD_SELECTED =
  "border-indigo-500 bg-indigo-50 text-indigo-950 hover:bg-indigo-100/80 dark:border-indigo-400 dark:bg-indigo-500/20 dark:text-white dark:hover:bg-indigo-500/25";
const CARD_UNSELECTED =
  "border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100 dark:hover:border-slate-500 dark:hover:bg-slate-800 dark:hover:text-white";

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
      className="flex min-h-[46px] w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left transition-colors hover:border-slate-300 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70 dark:hover:border-slate-500 dark:hover:bg-slate-800"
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

function crfQualityLabel(crf: number, t: TranslationDictionary): string {
  if (crf <= 18) return t.settingsPanel.crfVeryHigh;
  if (crf <= 22) return t.settingsPanel.crfHigh;
  if (crf <= 25) return t.settingsPanel.crfStandard;
  return t.settingsPanel.crfLight;
}

export function SettingsPanel({
  settings,
  profiles,
  videoCount,
  audioCount,
  totalVideoSecs,
  totalAudioSecs,
  isLoadingMedia,
  isExporting,
  onUpdateSetting,
  onSelectSimpleQuality,
  onSelectProfile,
  onSaveNewProfile,
  onUpdateCustomProfile,
  onDeleteProfile,
  onExport,
}: SettingsPanelProps) {
  const { t } = useTranslation();

  const durationModeOptions: { value: DurationMode; label: string }[] = [
    { value: "loopVideos", label: t.settingsPanel.durationLoopOption },
    { value: "cutMusic", label: t.settingsPanel.durationCutOption },
  ];

  const transitionOptions: { value: TransitionType; label: string }[] = [
    { value: "fade", label: t.settingsPanel.transitionFade },
    { value: "fadeBlack", label: t.settingsPanel.transitionFadeBlack },
    { value: "slide", label: t.settingsPanel.transitionSlide },
    { value: "none", label: t.settingsPanel.transitionNone },
  ];

  const qualityOptions: { value: QualityPreset; label: string; hint: string }[] = [
    {
      value: "standard1080p",
      label: t.settingsPanel.qualityStandardTitle,
      hint: t.settingsPanel.qualityStandardHint,
    },
    {
      value: "high1080p",
      label: t.settingsPanel.qualityHighTitle,
      hint: t.settingsPanel.qualityHighHint,
    },
    {
      value: "fast720p",
      label: t.settingsPanel.qualityFastTitle,
      hint: t.settingsPanel.qualityFastHint,
    },
  ];

  const resolutionOptions: { value: ResolutionPreset; label: string }[] = [
    { value: "720p", label: RESOLUTION_DIMENSIONS["720p"].label },
    { value: "1080p", label: RESOLUTION_DIMENSIONS["1080p"].label },
    { value: "1440p", label: RESOLUTION_DIMENSIONS["1440p"].label },
    { value: "4k", label: RESOLUTION_DIMENSIONS["4k"].label },
    { value: "custom", label: t.settingsPanel.resolutionCustom },
  ];

  const encoderOptions: { value: EncoderPreference; label: string }[] = [
    { value: "auto", label: t.settingsPanel.encoderAuto },
    { value: "libx264", label: t.settingsPanel.encoderCpu },
    { value: "h264_nvenc", label: t.settingsPanel.encoderNvenc },
    { value: "h264_qsv", label: t.settingsPanel.encoderQsv },
    { value: "h264_amf", label: t.settingsPanel.encoderAmf },
  ];

  const presetOptions: { value: EncodingPreset; label: string }[] = [
    { value: "ultrafast", label: t.settingsPanel.presetUltrafast },
    { value: "veryfast", label: t.settingsPanel.presetVeryfast },
    { value: "fast", label: t.settingsPanel.presetFast },
    { value: "medium", label: t.settingsPanel.presetMedium },
    { value: "slow", label: t.settingsPanel.presetSlow },
  ];

  const canExport = videoCount > 0 && audioCount > 0 && !isLoadingMedia && !isExporting;
  const disabledReason = (() => {
    if (isLoadingMedia) return t.settingsPanel.disabledLoading;
    if (videoCount === 0 && audioCount === 0) return t.settingsPanel.disabledBoth;
    if (videoCount === 0) return t.settingsPanel.disabledNoVideos;
    if (audioCount === 0) return t.settingsPanel.disabledNoAudios;
    return null;
  })();

  const durationHint = (() => {
    if (videoCount === 0 || audioCount === 0) return null;
    if (settings.durationMode === "loopVideos" && totalVideoSecs < totalAudioSecs) {
      return t.settingsPanel.hintLoopVideos;
    }
    if (settings.durationMode === "cutMusic" && totalAudioSecs > totalVideoSecs) {
      return t.settingsPanel.hintCutMusic;
    }
    return null;
  })();

  const transitionsDisabled = settings.transition === "none";
  const currentProfileConfig = extractProfileConfig(settings);

  return (
    <aside
      aria-label={t.settingsPanel.asideAria}
      className="flex min-h-0 flex-col rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
            <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="truncate text-base font-bold text-slate-900 dark:text-slate-50">
            {t.settingsPanel.optionsTitle}
          </h2>
        </div>

        <ProfilesDropdown
          profiles={profiles}
          activeProfileId={settings.activeProfileId}
          currentConfig={currentProfileConfig}
          onSelectProfile={onSelectProfile}
          onSaveNewProfile={onSaveNewProfile}
          onUpdateCustomProfile={onUpdateCustomProfile}
          onDeleteProfile={onDeleteProfile}
        />
      </div>

      <div className="custom-scrollbar min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-4">
        {/* Duration comparison */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-700 dark:bg-slate-800/70">
          <div className="flex items-center justify-between gap-2 text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            <span>{t.settingsPanel.videosDurationLabel(formatDuration(totalVideoSecs))}</span>
            <span className="text-slate-400 dark:text-slate-500" aria-hidden="true">
              |
            </span>
            <span>{t.settingsPanel.musicDurationLabel(formatDuration(totalAudioSecs))}</span>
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
            {t.settingsPanel.finalDurationTitle}
          </p>
          <div
            role="radiogroup"
            aria-label={t.settingsPanel.finalDurationTitle}
            className="space-y-2"
          >
            {durationModeOptions.map((opt) => {
              const selected = settings.durationMode === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => onUpdateSetting("durationMode", opt.value)}
                  className={`flex min-h-[46px] w-full cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-sm font-medium leading-snug transition-colors ${
                    selected ? CARD_SELECTED : CARD_UNSELECTED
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
            {t.settingsPanel.transitionTitle}
          </p>
          <div className="grid grid-cols-2 gap-2">
            {transitionOptions.map((opt) => {
              const selected = settings.transition === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onUpdateSetting("transition", opt.value)}
                  className={`min-h-[44px] cursor-pointer rounded-xl border px-3 py-2 text-sm leading-tight transition-colors ${
                    selected ? `font-semibold ${CARD_SELECTED}` : `font-medium ${CARD_UNSELECTED}`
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
            {t.settingsPanel.transitionDurationTitle}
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
                      ? "bg-white text-indigo-700 shadow-xs dark:bg-indigo-500/25 dark:text-white dark:ring-1 dark:ring-indigo-400/60"
                      : "text-slate-700 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-200 dark:hover:bg-slate-700/80 dark:hover:text-white"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Quality (Simple Mode) OR Detailed Render Controls (Advanced Mode) */}
        {!settings.advancedMode ? (
          <div className="space-y-2">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {t.settingsPanel.qualityTitle}
            </p>
            <div className="space-y-2">
              {qualityOptions.map((opt) => {
                const selected = settings.quality === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onSelectSimpleQuality(opt.value)}
                    className={`flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-left transition-colors ${
                      selected ? CARD_SELECTED : CARD_UNSELECTED
                    }`}
                  >
                    <div>
                      <p className="text-sm font-semibold">{opt.label}</p>
                      <p
                        className={`text-sm ${
                          selected
                            ? "text-indigo-800 dark:text-indigo-200"
                            : "text-slate-600 dark:text-slate-300"
                        }`}
                      >
                        {opt.hint}
                      </p>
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
        ) : (
          <div className="space-y-4 rounded-xl border border-indigo-200 bg-indigo-50/40 p-3.5 dark:border-indigo-500/35 dark:bg-indigo-950/25">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-bold text-indigo-950 dark:text-indigo-200">
                {t.settingsPanel.advancedTitle}
              </p>
              <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-sm font-semibold text-indigo-800 dark:bg-indigo-500/25 dark:text-indigo-200">
                {t.settingsPanel.advancedBadge}
              </span>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="adv-resolution"
                className="block text-sm font-semibold text-slate-800 dark:text-slate-100"
              >
                {t.settingsPanel.resolutionLabel}
              </label>
              <select
                id="adv-resolution"
                value={settings.resolutionPreset}
                onChange={(e) =>
                  onUpdateSetting("resolutionPreset", e.target.value as ResolutionPreset)
                }
                className="h-10 w-full cursor-pointer rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
              >
                {resolutionOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              {settings.resolutionPreset === "custom" && (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div>
                    <label
                      htmlFor="adv-width"
                      className="mb-1 block text-sm text-slate-700 dark:text-slate-300"
                    >
                      {t.settingsPanel.widthLabel}
                    </label>
                    <input
                      id="adv-width"
                      type="number"
                      min={256}
                      max={7680}
                      step={2}
                      value={settings.customWidth}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (Number.isFinite(val)) {
                          onUpdateSetting("customWidth", val);
                        }
                      }}
                      className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm tabular-nums text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="adv-height"
                      className="mb-1 block text-sm text-slate-700 dark:text-slate-300"
                    >
                      {t.settingsPanel.heightLabel}
                    </label>
                    <input
                      id="adv-height"
                      type="number"
                      min={256}
                      max={7680}
                      step={2}
                      value={settings.customHeight}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (Number.isFinite(val)) {
                          onUpdateSetting("customHeight", val);
                        }
                      }}
                      className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm tabular-nums text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                {t.settingsPanel.fpsLabel}
              </p>
              <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-200/70 p-1 dark:bg-slate-800">
                {FPS_OPTIONS.map((fpsVal) => {
                  const selected = settings.fps === fpsVal;
                  return (
                    <button
                      key={fpsVal}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => onUpdateSetting("fps", fpsVal)}
                      className={`h-10 cursor-pointer rounded-lg text-sm font-semibold tabular-nums transition-colors ${
                        selected
                          ? "bg-white text-indigo-700 shadow-xs dark:bg-indigo-500/25 dark:text-white dark:ring-1 dark:ring-indigo-400/60"
                          : "text-slate-700 hover:bg-slate-200 hover:text-slate-900 dark:text-slate-200 dark:hover:bg-slate-700 dark:hover:text-white"
                      }`}
                    >
                      {t.settingsPanel.fpsOption(fpsVal)}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="adv-encoder"
                className="block text-sm font-semibold text-slate-800 dark:text-slate-100"
              >
                {t.settingsPanel.encoderLabel}
              </label>
              <select
                id="adv-encoder"
                value={settings.encoder}
                onChange={(e) =>
                  onUpdateSetting("encoder", e.target.value as EncoderPreference)
                }
                className="h-10 w-full cursor-pointer rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
              >
                {encoderOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="adv-crf"
                  className="text-sm font-semibold text-slate-800 dark:text-slate-100"
                >
                  {t.settingsPanel.crfLabel}
                </label>
                <span className="rounded-lg bg-white px-2 py-0.5 text-sm font-semibold tabular-nums text-indigo-700 dark:bg-slate-800 dark:text-indigo-300">
                  {t.settingsPanel.crfValueLabel(
                    settings.crf,
                    crfQualityLabel(settings.crf, t)
                  )}
                </span>
              </div>
              <input
                id="adv-crf"
                type="range"
                min={14}
                max={30}
                step={1}
                value={settings.crf}
                onChange={(e) => onUpdateSetting("crf", Number(e.target.value))}
                className="h-2 w-full cursor-pointer accent-indigo-600 dark:accent-indigo-400"
              />
              <div className="flex justify-between text-sm text-slate-600 dark:text-slate-300">
                <span>{t.settingsPanel.crfMinHint}</span>
                <span>{t.settingsPanel.crfMaxHint}</span>
              </div>

              <label
                htmlFor="adv-preset"
                className="block pt-1 text-sm font-semibold text-slate-800 dark:text-slate-100"
              >
                {t.settingsPanel.presetLabel}
              </label>
              <select
                id="adv-preset"
                value={settings.encodingPreset}
                onChange={(e) =>
                  onUpdateSetting("encodingPreset", e.target.value as EncodingPreset)
                }
                className="h-10 w-full cursor-pointer rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
              >
                {presetOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                {t.settingsPanel.audioBitrateLabel}
              </p>
              <div className="grid grid-cols-4 gap-1 rounded-xl bg-slate-200/70 p-1 dark:bg-slate-800">
                {AUDIO_BITRATE_OPTIONS.map((kbps) => {
                  const selected = settings.audioBitrateKbps === kbps;
                  return (
                    <button
                      key={kbps}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => onUpdateSetting("audioBitrateKbps", kbps)}
                      className={`h-10 cursor-pointer rounded-lg text-sm font-semibold tabular-nums transition-colors ${
                        selected
                          ? "bg-white text-indigo-700 shadow-xs dark:bg-indigo-500/25 dark:text-white dark:ring-1 dark:ring-indigo-400/60"
                          : "text-slate-700 hover:bg-slate-200 hover:text-slate-900 dark:text-slate-200 dark:hover:bg-slate-700 dark:hover:text-white"
                      }`}
                    >
                      {kbps}k
                    </button>
                  );
                })}
              </div>

              <p className="pt-1 text-sm font-semibold text-slate-800 dark:text-slate-100">
                {t.settingsPanel.audioCrossfadeLabel}
              </p>
              <div className="grid grid-cols-5 gap-1 rounded-xl bg-slate-200/70 p-1 dark:bg-slate-800">
                {AUDIO_CROSSFADE_OPTIONS.map((secs) => {
                  const selected = settings.audioCrossfadeSecs === secs;
                  return (
                    <button
                      key={secs}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => onUpdateSetting("audioCrossfadeSecs", secs)}
                      className={`h-10 cursor-pointer rounded-lg text-sm font-semibold tabular-nums transition-colors ${
                        selected
                          ? "bg-white text-indigo-700 shadow-xs dark:bg-indigo-500/25 dark:text-white dark:ring-1 dark:ring-indigo-400/60"
                          : "text-slate-700 hover:bg-slate-200 hover:text-slate-900 dark:text-slate-200 dark:hover:bg-slate-700 dark:hover:text-white"
                      }`}
                    >
                      {secs}s
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Toggles */}
        <div className="space-y-2">
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {t.settingsPanel.extraTitle}
          </p>
          <ToggleRow
            label={t.settingsPanel.normalizeToggle}
            checked={settings.normalizeAudio}
            onToggle={() => onUpdateSetting("normalizeAudio", !settings.normalizeAudio)}
          />
          <ToggleRow
            label={t.settingsPanel.chaptersToggle}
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
          <span>{t.settingsPanel.exportButton}</span>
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
