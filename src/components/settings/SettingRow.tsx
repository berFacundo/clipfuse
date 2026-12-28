import type { ReactNode } from "react";
import { RotateCcw } from "lucide-react";

interface SettingGroupProps {
  title?: string;
  children: ReactNode;
}

export function SettingGroup({ title, children }: SettingGroupProps) {
  return (
    <section className="space-y-2.5">
      {title && (
        <h3 className="px-1 text-sm font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
          {title}
        </h3>
      )}
      <div className="space-y-2.5">{children}</div>
    </section>
  );
}

interface SettingRowProps {
  icon: ReactNode;
  title: string;
  description?: string;
  control: ReactNode;
  accent?: "slate" | "indigo" | "amber" | "emerald" | "pink" | "red";
  onClick?: () => void;
  ariaLabel?: string;
}

const ACCENT_CLASSES: Record<NonNullable<SettingRowProps["accent"]>, string> = {
  slate: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200",
  indigo: "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300",
  amber: "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300",
  emerald: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300",
  pink: "bg-pink-100 text-pink-700 dark:bg-pink-500/20 dark:text-pink-300",
  red: "bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300",
};

export function SettingRow({
  icon,
  title,
  description,
  control,
  accent = "slate",
  onClick,
  ariaLabel,
}: SettingRowProps) {
  const baseClass =
    "flex min-h-[68px] w-full items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-left transition-colors dark:border-slate-700/80 dark:bg-slate-800/70";

  const content = (
    <>
      <div className="flex min-w-0 flex-1 items-center gap-3.5">
        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${ACCENT_CLASSES[accent]}`}
          aria-hidden="true"
        >
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-50">{title}</p>
          {description && (
            <p className="mt-0.5 text-sm leading-snug text-slate-600 dark:text-slate-300">
              {description}
            </p>
          )}
        </div>
      </div>
      <div className="shrink-0">{control}</div>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={ariaLabel}
        className={`${baseClass} cursor-pointer hover:border-slate-300 hover:bg-slate-50 dark:hover:border-slate-500 dark:hover:bg-slate-800`}
      >
        {content}
      </button>
    );
  }

  return <div className={baseClass}>{content}</div>;
}

interface SwitchControlProps {
  checked: boolean;
  onChange: () => void;
  ariaLabel: string;
}

export function SwitchControl({ checked, onChange, ariaLabel }: SwitchControlProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      onClick={onChange}
      className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
        checked ? "bg-indigo-600 dark:bg-indigo-500" : "bg-slate-300 dark:bg-slate-600"
      }`}
    >
      <span
        className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
          checked ? "translate-x-6" : "translate-x-1"
        }`}
      />
    </button>
  );
}

interface ResetPageRowProps {
  title: string;
  description: string;
  buttonLabel: string;
  onReset: () => void;
}

export function ResetPageRow({
  title,
  description,
  buttonLabel,
  onReset,
}: ResetPageRowProps) {
  return (
    <div className="pt-2">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/90 bg-slate-50/80 px-4 py-3.5 dark:border-slate-800 dark:bg-slate-900/70">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
            aria-hidden="true"
          >
            <RotateCcw className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-800 dark:text-slate-100">{title}</p>
            <p className="text-sm text-slate-600 dark:text-slate-400">{description}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition-colors hover:border-slate-400 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-slate-500 dark:hover:bg-slate-700 dark:hover:text-white"
        >
          {buttonLabel}
        </button>
      </div>
    </div>
  );
}
