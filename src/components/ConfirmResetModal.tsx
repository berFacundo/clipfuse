import { useEffect } from "react";
import { RotateCcw } from "lucide-react";

interface ConfirmResetModalProps {
  open: boolean;
  videoCount: number;
  audioCount: number;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmResetModal({
  open,
  videoCount,
  audioCount,
  onConfirm,
  onCancel,
}: ConfirmResetModalProps) {
  useEffect(() => {
    if (!open) {
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onCancel();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onCancel]);

  if (!open) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-reset-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onCancel();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
            <RotateCcw className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h2
              id="confirm-reset-title"
              className="text-lg font-bold text-slate-900 dark:text-slate-50"
            >
              ¿Empezar un proyecto nuevo?
            </h2>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Se van a quitar {videoCount === 1 ? "1 video" : `${videoCount} videos`} y{" "}
              {audioCount === 1 ? "1 canción" : `${audioCount} canciones`} de las listas. Tus
              archivos originales no se borran.
            </p>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex h-11 cursor-pointer items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 dark:hover:text-white"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="inline-flex h-11 cursor-pointer items-center justify-center rounded-xl bg-red-600 px-4 text-sm font-bold text-white transition-colors hover:bg-red-700 dark:bg-red-600 dark:hover:bg-red-500"
          >
            Empezar de cero
          </button>
        </div>
      </div>
    </div>
  );
}
