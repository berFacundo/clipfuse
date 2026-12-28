import {
  AlertCircle,
  CheckCircle2,
  FolderOpen,
  Loader2,
  XCircle,
} from "lucide-react";
import { useTranslation } from "../i18n";
import type { ExportModalState } from "../types/media";
import { formatDuration, formatEta, getFileNameFromPath } from "../utils/format";

interface ExportModalProps {
  state: ExportModalState;
  onCancel: () => void;
  onOpenFolder: () => void;
  onClose: () => void;
}

export function ExportModal({ state, onCancel, onOpenFolder, onClose }: ExportModalProps) {
  const { t } = useTranslation();

  if (state.stage === "idle") {
    return null;
  }

  const clampedPercent = Math.min(100, Math.max(0, state.percent));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        {(state.stage === "preparing" || state.stage === "encoding") && (
          <div className="space-y-5">
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-300">
                <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
              </div>
              <div>
                <h3
                  id="export-modal-title"
                  className="text-lg font-bold text-slate-900 dark:text-slate-50"
                >
                  {state.stage === "preparing"
                    ? t.exportModal.preparingTitle
                    : t.exportModal.encodingTitle}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  {t.exportModal.doNotClose}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-2xl font-bold tabular-nums text-indigo-700 dark:text-indigo-300">
                  {Math.round(clampedPercent)}%
                </span>
                <span className="text-sm font-medium tabular-nums text-slate-600 dark:text-slate-300">
                  {formatDuration(state.currentSecs)} / {formatDuration(state.totalSecs)}
                </span>
              </div>

              <div
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(clampedPercent)}
                className="h-3.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
              >
                <div
                  className="h-full rounded-full bg-indigo-600 transition-all duration-200 dark:bg-indigo-500"
                  style={{ width: `${clampedPercent}%` }}
                />
              </div>

              <p className="text-sm text-slate-600 dark:text-slate-300">
                {t.exportModal.timeLeft(formatEta(state.etaSecs, t))}
              </p>
            </div>

            <button
              type="button"
              onClick={onCancel}
              disabled={state.isCancelling}
              className="inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-xl bg-red-600 px-4 text-sm font-bold text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {state.isCancelling ? t.exportModal.cancelling : t.exportModal.cancel}
            </button>
          </div>
        )}

        {state.stage === "done" && (
          <div className="space-y-5 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
              <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
            </div>

            <div className="space-y-1.5">
              <h3
                id="export-modal-title"
                className="text-xl font-bold text-slate-900 dark:text-slate-50"
              >
                {t.exportModal.doneTitle}
              </h3>
              {state.outputPath && (
                <p
                  title={state.outputPath}
                  className="truncate rounded-xl bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-800 dark:bg-slate-800 dark:text-slate-100"
                >
                  {getFileNameFromPath(state.outputPath)}
                </p>
              )}
              {state.chaptersPath && (
                <p className="text-sm leading-snug text-slate-600 dark:text-slate-300">
                  {t.exportModal.chaptersSavedNote}
                </p>
              )}
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={onOpenFolder}
                className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 text-base font-bold text-white shadow-sm transition-colors hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600"
              >
                <FolderOpen className="h-5 w-5" aria-hidden="true" />
                <span>{t.exportModal.openFolder}</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 dark:hover:text-white"
              >
                {t.exportModal.close}
              </button>
            </div>
          </div>
        )}

        {state.stage === "cancelled" && (
          <div className="space-y-5 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              <XCircle className="h-8 w-8" aria-hidden="true" />
            </div>

            <div className="space-y-1.5">
              <h3
                id="export-modal-title"
                className="text-lg font-bold text-slate-900 dark:text-slate-50"
              >
                {t.exportModal.cancelledTitle}
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {t.exportModal.cancelledBody}
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-slate-200 dark:text-slate-950 dark:hover:bg-white"
            >
              {t.exportModal.back}
            </button>
          </div>
        )}

        {state.stage === "error" && (
          <div className="space-y-5 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-100 text-red-700 dark:bg-red-950/70 dark:text-red-300">
              <AlertCircle className="h-8 w-8" aria-hidden="true" />
            </div>

            <div className="space-y-2">
              <h3
                id="export-modal-title"
                className="text-lg font-bold text-slate-900 dark:text-slate-50"
              >
                {t.exportModal.errorTitle}
              </h3>
              <p className="max-h-32 overflow-y-auto whitespace-pre-line rounded-xl bg-red-50 px-3.5 py-2.5 text-left text-sm text-red-900 dark:bg-red-950/50 dark:text-red-200">
                {state.errorMessage || t.exportModal.errorFallback}
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-slate-200 dark:text-slate-950 dark:hover:bg-white"
            >
              {t.exportModal.close}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
