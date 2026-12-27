import { Moon, Sun } from "lucide-react";
import { APP_NAME, APP_SUBTITLE } from "../constants/app";
import { AppLogo } from "./AppLogo";

interface HeaderProps {
  darkMode: boolean;
  onToggleDarkMode: () => void;
}

export function Header({ darkMode, onToggleDarkMode }: HeaderProps) {
  return (
    <header className="flex shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-5 py-3 shadow-xs transition-colors dark:border-slate-800 dark:bg-slate-900">
      <div className="flex min-w-0 items-center gap-3">
        <AppLogo size={38} className="shrink-0 drop-shadow-xs" />
        <div className="min-w-0">
          <h1 className="truncate text-lg font-bold leading-tight tracking-tight text-slate-900 dark:text-slate-50">
            {APP_NAME}
          </h1>
          <p className="truncate text-sm text-slate-600 dark:text-slate-300">
            {APP_SUBTITLE}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={onToggleDarkMode}
        aria-pressed={darkMode}
        aria-label={darkMode ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
        className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
      >
        {darkMode ? (
          <>
            <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
            <span>Modo claro</span>
          </>
        ) : (
          <>
            <Moon className="h-4 w-4 text-indigo-600" aria-hidden="true" />
            <span>Modo oscuro</span>
          </>
        )}
      </button>
    </header>
  );
}
