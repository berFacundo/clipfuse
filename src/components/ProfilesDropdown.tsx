import { useEffect, useRef, useState } from "react";
import { Bookmark, Check, ChevronDown, Plus, Save, Trash2 } from "lucide-react";
import { profileConfigsMatch } from "../constants/profiles";
import { useTranslation, type TranslationDictionary } from "../i18n";
import type { RenderProfile, RenderProfileConfig } from "../types/media";

interface ProfilesDropdownProps {
  profiles: RenderProfile[];
  activeProfileId: string | null;
  currentConfig: RenderProfileConfig;
  onSelectProfile: (profile: RenderProfile) => void;
  onSaveNewProfile: (name: string) => void;
  onUpdateCustomProfile: (id: string) => void;
  onDeleteProfile: (id: string) => void;
}

function getProfileDisplayName(profile: RenderProfile, t: TranslationDictionary): string {
  if (!profile.builtIn) {
    return profile.name;
  }
  switch (profile.id) {
    case "builtin-standard-1080p":
      return t.profiles.builtInStandard1080p;
    case "builtin-high-1080p":
      return t.profiles.builtInHigh1080p;
    case "builtin-fast-720p":
      return t.profiles.builtInFast720p;
    default:
      return profile.name;
  }
}

export function ProfilesDropdown({
  profiles,
  activeProfileId,
  currentConfig,
  onSelectProfile,
  onSaveNewProfile,
  onUpdateCustomProfile,
  onDeleteProfile,
}: ProfilesDropdownProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [showSaveForm, setShowSaveForm] = useState(false);
  const [newName, setNewName] = useState("");
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const builtInProfiles = profiles.filter((p) => p.builtIn);
  const customProfiles = profiles.filter((p) => !p.builtIn);

  const exactMatch =
    profiles.find(
      (p) => p.id === activeProfileId && profileConfigsMatch(p.config, currentConfig)
    ) ?? profiles.find((p) => profileConfigsMatch(p.config, currentConfig));

  const activeCustomModified =
    !exactMatch && customProfiles.find((p) => p.id === activeProfileId);

  const buttonLabel = exactMatch
    ? getProfileDisplayName(exactMatch, t)
    : activeCustomModified
      ? `${activeCustomModified.name} *`
      : t.profiles.customLabel;

  useEffect(() => {
    if (!open) {
      setShowSaveForm(false);
      setNewName("");
      return;
    }

    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (showSaveForm) {
      inputRef.current?.focus();
    }
  }, [showSaveForm]);

  const handleSubmitNew = () => {
    const trimmed = newName.trim();
    if (!trimmed) {
      return;
    }
    onSaveNewProfile(trimmed);
    setNewName("");
    setShowSaveForm(false);
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t.profiles.triggerAria}
        className="inline-flex h-10 max-w-[195px] cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-semibold text-slate-800 transition-colors hover:border-slate-400 hover:bg-slate-100 hover:text-slate-950 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-slate-500 dark:hover:bg-slate-700 dark:hover:text-white"
      >
        <Bookmark
          className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400"
          aria-hidden="true"
        />
        <span className="truncate">{buttonLabel}</span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-slate-500 transition-transform dark:text-slate-300 ${
            open ? "rotate-180" : ""
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-40 mt-2 w-72 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900"
        >
          <div className="custom-scrollbar max-h-72 space-y-3 overflow-y-auto p-2.5">
            <div>
              <p className="px-2 pb-1 text-sm font-semibold text-slate-500 dark:text-slate-400">
                {t.profiles.builtInHeader}
              </p>
              <div className="space-y-1">
                {builtInProfiles.map((profile) => {
                  const isActive = exactMatch?.id === profile.id;
                  return (
                    <button
                      key={profile.id}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onSelectProfile(profile);
                        setOpen(false);
                      }}
                      className={`flex min-h-[40px] w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-sm font-medium transition-colors ${
                        isActive
                          ? "bg-indigo-50 font-semibold text-indigo-950 dark:bg-indigo-500/20 dark:text-white"
                          : "text-slate-800 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800 dark:hover:text-white"
                      }`}
                    >
                      <span className="truncate">{getProfileDisplayName(profile, t)}</span>
                      {isActive && (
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

            {customProfiles.length > 0 && (
              <div className="border-t border-slate-200 pt-2.5 dark:border-slate-800">
                <p className="px-2 pb-1 text-sm font-semibold text-slate-500 dark:text-slate-400">
                  {t.profiles.myProfilesHeader}
                </p>
                <div className="space-y-1">
                  {customProfiles.map((profile) => {
                    const isActive = exactMatch?.id === profile.id;
                    return (
                      <div key={profile.id} className="flex items-center gap-1">
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            onSelectProfile(profile);
                            setOpen(false);
                          }}
                          className={`flex min-h-[40px] min-w-0 flex-1 cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-sm font-medium transition-colors ${
                            isActive
                              ? "bg-indigo-50 font-semibold text-indigo-950 dark:bg-indigo-500/20 dark:text-white"
                              : "text-slate-800 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800 dark:hover:text-white"
                          }`}
                        >
                          <span className="truncate">{profile.name}</span>
                          {isActive && (
                            <Check
                              className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-300"
                              aria-hidden="true"
                            />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteProfile(profile.id)}
                          aria-label={t.profiles.deleteAria(profile.name)}
                          className="flex h-10 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-red-100 hover:text-red-700 dark:text-slate-400 dark:hover:bg-red-950/70 dark:hover:text-red-300"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="space-y-2 border-t border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-950/60">
            {activeCustomModified && (
              <button
                type="button"
                onClick={() => {
                  onUpdateCustomProfile(activeCustomModified.id);
                  setOpen(false);
                }}
                className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-indigo-300 bg-indigo-50 px-3 text-sm font-semibold text-indigo-900 transition-colors hover:bg-indigo-100 dark:border-indigo-500/50 dark:bg-indigo-500/20 dark:text-indigo-100 dark:hover:bg-indigo-500/30"
              >
                <Save className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {t.profiles.updateNamed(activeCustomModified.name)}
                </span>
              </button>
            )}

            {showSaveForm ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSubmitNew();
                }}
                className="space-y-2"
              >
                <input
                  ref={inputRef}
                  type="text"
                  maxLength={32}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder={t.profiles.namePlaceholder}
                  aria-label={t.profiles.nameAria}
                  className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400"
                />
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setShowSaveForm(false);
                      setNewName("");
                    }}
                    className="h-10 flex-1 cursor-pointer rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    {t.profiles.cancel}
                  </button>
                  <button
                    type="submit"
                    disabled={newName.trim().length === 0}
                    className="h-10 flex-1 cursor-pointer rounded-xl bg-indigo-600 px-3 text-sm font-bold text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-indigo-500 dark:hover:bg-indigo-600"
                  >
                    {t.profiles.save}
                  </button>
                </div>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setShowSaveForm(true)}
                className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 transition-colors hover:border-slate-400 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-slate-500 dark:hover:bg-slate-700 dark:hover:text-white"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>{t.profiles.saveCurrent}</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
