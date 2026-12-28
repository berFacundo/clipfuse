import { RotateCcw, Settings } from "lucide-react";
import { APP_NAME } from "../constants/app";
import { useTranslation } from "../i18n";
import { AppLogo } from "./AppLogo";

interface HeaderProps {
  hasMedia: boolean;
  isExporting: boolean;
  onResetProject: () => void;
  onOpenSettings: () => void;
}

export function Header({
  hasMedia,
  isExporting,
  onResetProject,
  onOpenSettings,
}: HeaderProps) {
  const { t } = useTranslation();

  return (
    <header className="flex shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-5 py-3 shadow-xs transition-colors dark:border-slate-800 dark:bg-slate-900">
      <div className="flex min-w-0 items-center gap-3">
        <AppLogo size={38} className="shrink-0 drop-shadow-xs" />
        <div className="min-w-0">
          <h1 className="truncate text-lg font-bold leading-tight tracking-tight text-slate-900 dark:text-slate-50">
            {APP_NAME}
          </h1>
          <p className="truncate text-sm text-slate-600 dark:text-slate-300">
            {t.app.subtitle}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={onResetProject}
          disabled={!hasMedia || isExporting}
          aria-label={t.header.newProjectAria}
          className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-45 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-slate-500 dark:hover:bg-slate-700 dark:hover:text-white"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>{t.header.newProject}</span>
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          aria-label={t.header.settingsAria}
          className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-sm font-semibold text-slate-800 transition-colors hover:border-slate-400 hover:bg-slate-100 hover:text-slate-950 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-slate-500 dark:hover:bg-slate-700 dark:hover:text-white"
        >
          <Settings
            className="h-4 w-4 text-indigo-600 dark:text-indigo-400"
            aria-hidden="true"
          />
          <span>{t.header.settings}</span>
        </button>
      </div>
    </header>
  );
}
