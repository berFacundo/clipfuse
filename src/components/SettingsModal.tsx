import { useEffect } from "react";
import { Check, Moon, Settings, Sun, X } from "lucide-react";
import type { AppSettings, StartupBehavior, ThemeId } from "../types/media";

interface SettingsModalProps {
  open: boolean;
  settings: AppSettings;
  onUpdateSetting: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
  onClose: () => void;
}

const THEME_OPTIONS: { value: ThemeId; label: string; description: string }[] = [
  { value: "light", label: "Claro", description: "Fondo luminoso de alto contraste" },
  { value: "dark", label: "Oscuro", description: "Ideal para poca luz" },
];

const STARTUP_OPTIONS: {
  value: StartupBehavior;
  label: string;
  description: string;
}[] = [
  {
    value: "resume",
    label: "Continuar donde lo dejé",
    description:
      "Restaura tu lista de videos y canciones al volver a abrir la app. Si moviste o borraste algún archivo, se omite automáticamente.",
  },
  {
    value: "fresh",
    label: "Empezar desde cero",
    description:
      "Abre siempre con las listas vacías, manteniendo tus ajustes y perfiles guardados.",
  },
];

export function SettingsModal({
  open,
  settings,
  onUpdateSetting,
  onClose,
}: SettingsModalProps) {
  useEffect(() => {
    if (!open) {
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
    >
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
              <Settings className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2
              id="settings-modal-title"
              className="text-lg font-bold text-slate-900 dark:text-slate-50"
            >
              Ajustes
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ajustes"
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="custom-scrollbar min-h-0 flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {/* 1. Apariencia */}
          <section className="space-y-2.5">
            <h3 className="text-sm font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              Apariencia
            </h3>
            <div role="radiogroup" aria-label="Tema visual" className="grid grid-cols-2 gap-2.5">
              {THEME_OPTIONS.map((opt) => {
                const selected = settings.theme === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => onUpdateSetting("theme", opt.value)}
                    className={`flex min-h-[60px] cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors ${
                      selected
                        ? "border-indigo-500 bg-indigo-50 text-indigo-950 hover:bg-indigo-100/80 dark:border-indigo-400 dark:bg-indigo-500/20 dark:text-white dark:hover:bg-indigo-500/25"
                        : "border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100 dark:hover:border-slate-500 dark:hover:bg-slate-800 dark:hover:text-white"
                    }`}
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                        opt.value === "light"
                          ? "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300"
                          : "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/25 dark:text-indigo-200"
                      }`}
                      aria-hidden="true"
                    >
                      {opt.value === "light" ? (
                        <Sun className="h-5 w-5" />
                      ) : (
                        <Moon className="h-5 w-5" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold">{opt.label}</p>
                      <p className="text-sm leading-snug text-slate-600 dark:text-slate-300">
                        {opt.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 2. Calidad de video avanzada */}
          <section className="space-y-2.5">
            <h3 className="text-sm font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              Calidad de video avanzada
            </h3>
            <button
              type="button"
              role="switch"
              aria-checked={settings.advancedMode}
              onClick={() => onUpdateSetting("advancedMode", !settings.advancedMode)}
              className="flex min-h-[54px] w-full cursor-pointer items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-left transition-colors hover:border-slate-300 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70 dark:hover:border-slate-500 dark:hover:bg-slate-800"
            >
              <div className="space-y-0.5">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Mostrar ajustes avanzados de renderizado
                </p>
                <p className="text-sm leading-snug text-slate-600 dark:text-slate-300">
                  {settings.advancedMode
                    ? "Mostrando controles detallados de resolución, fluidez, codificador, compresión y audio en el panel derecho."
                    : "Modo simple activo: elegí perfiles listos sin configuraciones técnicas."}
                </p>
              </div>
              <span
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                  settings.advancedMode
                    ? "bg-indigo-600 dark:bg-indigo-500"
                    : "bg-slate-300 dark:bg-slate-600"
                }`}
                aria-hidden="true"
              >
                <span
                  className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                    settings.advancedMode ? "translate-x-5" : "translate-x-0.5"
                  }`}
                />
              </span>
            </button>
          </section>

          {/* 3. Sesión al cerrar */}
          <section className="space-y-2.5">
            <h3 className="text-sm font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              Sesión al cerrar
            </h3>
            <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
              Al abrir ClipFuse:
            </p>
            <div role="radiogroup" aria-label="Comportamiento al abrir ClipFuse" className="space-y-2">
              {STARTUP_OPTIONS.map((opt) => {
                const selected = settings.startupBehavior === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => onUpdateSetting("startupBehavior", opt.value)}
                    className={`flex min-h-[54px] w-full cursor-pointer items-start gap-3 rounded-xl border px-4 py-3 text-left transition-colors ${
                      selected
                        ? "border-indigo-500 bg-indigo-50 text-indigo-950 hover:bg-indigo-100/80 dark:border-indigo-400 dark:bg-indigo-500/20 dark:text-white dark:hover:bg-indigo-500/25"
                        : "border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100 dark:hover:border-slate-500 dark:hover:bg-slate-800 dark:hover:text-white"
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                        selected
                          ? "border-indigo-600 bg-indigo-600 text-white dark:border-indigo-400 dark:bg-indigo-500"
                          : "border-slate-400 dark:border-slate-500"
                      }`}
                      aria-hidden="true"
                    >
                      {selected && <Check className="h-3 w-3 stroke-[3]" />}
                    </span>
                    <div className="space-y-0.5">
                      <p className="text-sm font-semibold">{opt.label}</p>
                      <p className="text-sm leading-snug text-slate-600 dark:text-slate-300">
                        {opt.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        <div className="flex shrink-0 justify-end border-t border-slate-200 px-6 py-3.5 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-11 cursor-pointer items-center justify-center rounded-xl bg-indigo-600 px-6 text-sm font-bold text-white transition-colors hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600"
          >
            Listo
          </button>
        </div>
      </div>
    </div>
  );
}
