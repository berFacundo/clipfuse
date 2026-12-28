import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

interface CollapsibleSettingRowProps {
  icon: ReactNode;
  title: string;
  description?: string;
  defaultOpen?: boolean;
  children: ReactNode;
}

export function CollapsibleSettingRow({
  icon,
  title,
  description,
  defaultOpen = false,
  children,
}: CollapsibleSettingRowProps) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white transition-colors dark:border-slate-700/80 dark:bg-slate-800/70">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="flex min-h-[68px] w-full cursor-pointer items-center justify-between gap-4 px-4 py-3.5 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800"
      >
        <div className="flex min-w-0 flex-1 items-center gap-3.5">
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-700/80 dark:text-slate-200"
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
        <ChevronDown
          className={`h-5 w-5 shrink-0 text-slate-500 transition-transform duration-200 dark:text-slate-300 ${
            open ? "rotate-180" : ""
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div className="border-t border-slate-200 bg-slate-50/70 px-4 py-3 dark:border-slate-700/80 dark:bg-slate-900/50">
          {children}
        </div>
      )}
    </div>
  );
}
