import { useEffect, useMemo, useState } from "react";
import {
  Globe,
  History,
  Moon,
  Search,
  SlidersHorizontal,
  Sun,
  X,
} from "lucide-react";
import { SUPPORTED_LANGUAGES, useTranslation, type LanguageId } from "../i18n";
import type {
  AppSettings,
  StartupBehavior,
  ThemeId,
  UpdateCheckResult,
} from "../types/media";
import { AboutSection } from "./settings/AboutSection";
import {
  SEARCHABLE_SETTINGS,
  SETTINGS_CATEGORIES,
  type SettingsCategoryId,
} from "./settings/settingsConfig";
import { ResetPageRow, SettingGroup, SettingRow, SwitchControl } from "./settings/SettingRow";

interface SettingsModalProps {
  open: boolean;
  settings: AppSettings;
  onUpdateSetting: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
  onResetGeneral: () => void;
  onResetAppearance: () => void;
  onResetRendering: () => void;
  onNotify: (message: string) => void;
  initialUpdateCheck?: UpdateCheckResult | null;
  onClose: () => void;
}

export function SettingsModal({
  open,
  settings,
  onUpdateSetting,
  onResetGeneral,
  onResetAppearance,
  onResetRendering,
  onNotify,
  initialUpdateCheck,
  onClose,
}: SettingsModalProps) {
  const { t } = useTranslation();
  const [activeCategory, setActiveCategory] = useState<SettingsCategoryId>("general");
  const [searchQuery, setSearchQuery] = useState("");
  const [resetMessage, setResetMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setSearchQuery("");
      setResetMessage(null);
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

  const trimmedQuery = searchQuery.trim().toLowerCase();

  const matchingItemIds = useMemo(() => {
    if (!trimmedQuery) {
      return null;
    }
    const matched = new Set<string>();
    for (const entry of SEARCHABLE_SETTINGS) {
      if (entry.getText(t).toLowerCase().includes(trimmedQuery)) {
        matched.add(entry.id);
      }
    }
    return matched;
  }, [t, trimmedQuery]);

  if (!open) {
    return null;
  }

  const isSearching = matchingItemIds !== null;
  const activeCategoryDef = SETTINGS_CATEGORIES.find((c) => c.id === activeCategory);

  const handleResetPage = (fn: () => void) => {
    fn();
    setResetMessage(t.settingsModal.resetPageDone);
    window.setTimeout(() => setResetMessage(null), 2500);
  };

  const renderGeneral = (filter?: Set<string>) => {
    const showLang = !filter || filter.has("language");
    const showStartup = !filter || filter.has("startupBehavior");
    if (!showLang && !showStartup) return null;

    return (
      <div className="space-y-6">
        {showLang && (
          <SettingGroup title={t.settingsModal.general.languageSection}>
            <SettingRow
              icon={<Globe className="h-5 w-5" />}
              accent="indigo"
              title={t.settingsModal.general.languageTitle}
              description={t.settingsModal.general.languageDescription}
              control={
                <select
                  aria-label={t.settingsModal.general.languageTitle}
                  value={settings.language}
                  onChange={(e) =>
                    onUpdateSetting("language", e.target.value as LanguageId)
                  }
                  className="h-10 min-w-[140px] cursor-pointer rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                >
                  {SUPPORTED_LANGUAGES.map((lang) => (
                    <option key={lang.id} value={lang.id}>
                      {lang.label}
                    </option>
                  ))}
                </select>
              }
            />
          </SettingGroup>
        )}

        {showStartup && (
          <SettingGroup title={t.settingsModal.general.startupSection}>
            <SettingRow
              icon={<History className="h-5 w-5" />}
              accent="emerald"
              title={t.settingsModal.general.startupTitle}
              description={t.settingsModal.general.startupDescription}
              control={
                <select
                  aria-label={t.settingsModal.general.startupTitle}
                  value={settings.startupBehavior}
                  onChange={(e) =>
                    onUpdateSetting(
                      "startupBehavior",
                      e.target.value as StartupBehavior
                    )
                  }
                  className="h-10 min-w-[210px] cursor-pointer rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value="resume">{t.settingsModal.general.startupResume}</option>
                  <option value="fresh">{t.settingsModal.general.startupFresh}</option>
                </select>
              }
            />
          </SettingGroup>
        )}

        {!filter && (
          <ResetPageRow
            title={t.settingsModal.resetPageTitle}
            description={t.settingsModal.resetPageDescription}
            buttonLabel={t.settingsModal.resetPageButton}
            onReset={() => handleResetPage(onResetGeneral)}
          />
        )}
      </div>
    );
  };

  const renderAppearance = (filter?: Set<string>) => {
    const showTheme = !filter || filter.has("theme");
    if (!showTheme) return null;

    const themes: { value: ThemeId; label: string }[] = [
      { value: "light", label: t.settingsModal.appearance.themeLight },
      { value: "dark", label: t.settingsModal.appearance.themeDark },
    ];

    return (
      <div className="space-y-6">
        <SettingGroup title={t.settingsModal.appearance.themeSection}>
          <SettingRow
            icon={
              settings.theme === "dark" ? (
                <Moon className="h-5 w-5" />
              ) : (
                <Sun className="h-5 w-5" />
              )
            }
            accent={settings.theme === "dark" ? "indigo" : "amber"}
            title={t.settingsModal.appearance.themeTitle}
            description={t.settingsModal.appearance.themeDescription}
            control={
              <div
                role="radiogroup"
                aria-label={t.settingsModal.appearance.themeTitle}
                className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-900"
              >
                {themes.map((opt) => {
                  const selected = settings.theme === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => onUpdateSetting("theme", opt.value)}
                      className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg px-3.5 text-sm font-semibold transition-colors ${
                        selected
                          ? "bg-white text-indigo-700 shadow-xs dark:bg-indigo-500/25 dark:text-white dark:ring-1 dark:ring-indigo-400/60"
                          : "text-slate-700 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-200 dark:hover:bg-slate-700/80 dark:hover:text-white"
                      }`}
                    >
                      {opt.value === "light" ? (
                        <Sun className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Moon className="h-4 w-4" aria-hidden="true" />
                      )}
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            }
          />
        </SettingGroup>

        {!filter && (
          <ResetPageRow
            title={t.settingsModal.resetPageTitle}
            description={t.settingsModal.resetPageDescription}
            buttonLabel={t.settingsModal.resetPageButton}
            onReset={() => handleResetPage(onResetAppearance)}
          />
        )}
      </div>
    );
  };

  const renderRendering = (filter?: Set<string>) => {
    const showAdvanced = !filter || filter.has("advancedMode");
    if (!showAdvanced) return null;

    return (
      <div className="space-y-6">
        <SettingGroup title={t.settingsModal.rendering.advancedSection}>
          <SettingRow
            icon={<SlidersHorizontal className="h-5 w-5" />}
            accent="indigo"
            title={t.settingsModal.rendering.advancedTitle}
            description={
              settings.advancedMode
                ? t.settingsModal.rendering.advancedDescriptionOn
                : t.settingsModal.rendering.advancedDescriptionOff
            }
            control={
              <SwitchControl
                checked={settings.advancedMode}
                onChange={() =>
                  onUpdateSetting("advancedMode", !settings.advancedMode)
                }
                ariaLabel={t.settingsModal.rendering.advancedTitle}
              />
            }
          />
        </SettingGroup>

        {!filter && (
          <ResetPageRow
            title={t.settingsModal.resetPageTitle}
            description={t.settingsModal.resetPageDescription}
            buttonLabel={t.settingsModal.resetPageButton}
            onReset={() => handleResetPage(onResetRendering)}
          />
        )}
      </div>
    );
  };

  const renderContent = () => {
    if (isSearching && matchingItemIds) {
      if (matchingItemIds.size === 0) {
        return (
          <div className="flex h-64 flex-col items-center justify-center text-center">
            <Search
              className="mb-3 h-10 w-10 text-slate-400 dark:text-slate-500"
              aria-hidden="true"
            />
            <p className="text-base font-semibold text-slate-800 dark:text-slate-100">
              {t.settingsModal.noResultsTitle}
            </p>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              {t.settingsModal.noResultsSubtitle}
            </p>
          </div>
        );
      }

      const hasAboutMatch =
        matchingItemIds.has("aboutInfo") ||
        matchingItemIds.has("aboutUpdates") ||
        matchingItemIds.has("aboutGithub") ||
        matchingItemIds.has("aboutOpenSource");

      return (
        <div className="space-y-6">
          {renderGeneral(matchingItemIds)}
          {renderAppearance(matchingItemIds)}
          {renderRendering(matchingItemIds)}
          {hasAboutMatch && (
            <AboutSection
              settings={settings}
              onUpdateSetting={onUpdateSetting}
              onNotify={onNotify}
              initialUpdateCheck={initialUpdateCheck}
              filterIds={matchingItemIds}
            />
          )}
        </div>
      );
    }

    switch (activeCategory) {
      case "general":
        return renderGeneral();
      case "appearance":
        return renderAppearance();
      case "rendering":
        return renderRendering();
      case "about":
        return (
          <AboutSection
            settings={settings}
            onUpdateSetting={onUpdateSetting}
            onNotify={onNotify}
            initialUpdateCheck={initialUpdateCheck}
          />
        );
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-overlay-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-md"
    >
      <div className="flex h-[calc(100vh-4rem)] max-h-[860px] w-[calc(100vw-4rem)] max-w-6xl overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 shadow-2xl dark:border-slate-700/80 dark:bg-slate-950">
        {/* Left Sidebar */}
        <aside className="flex w-64 shrink-0 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="px-5 pt-5 pb-3">
            <h2
              id="settings-overlay-title"
              className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50"
            >
              {t.settingsModal.title}
            </h2>
          </div>

          <div className="px-4 pb-3">
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-400"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.settingsModal.searchPlaceholder}
                aria-label={t.settingsModal.searchPlaceholder}
                className="h-10 w-full rounded-xl border border-slate-300 bg-slate-50 pr-9 pl-9 text-sm text-slate-900 placeholder:text-slate-500 transition-colors focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-indigo-400 dark:focus:bg-slate-800"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label={t.settingsModal.clearSearchAria}
                  className="absolute top-1/2 right-2 flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <nav
            aria-label={t.settingsModal.title}
            className="custom-scrollbar min-h-0 flex-1 space-y-1 overflow-y-auto px-3 py-2"
          >
            {SETTINGS_CATEGORIES.map((category) => {
              const Icon = category.icon;
              const isActive = !isSearching && activeCategory === category.id;
              return (
                <button
                  key={category.id}
                  type="button"
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => {
                    setActiveCategory(category.id);
                    setSearchQuery("");
                    setResetMessage(null);
                  }}
                  className={`relative flex h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3.5 text-left text-sm font-semibold transition-colors ${
                    isActive
                      ? "bg-indigo-50 text-indigo-900 dark:bg-indigo-500/20 dark:text-white"
                      : "text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                  }`}
                >
                  {isActive && (
                    <span
                      className="absolute top-2 bottom-2 left-0 w-1 rounded-r-full bg-indigo-600 dark:bg-indigo-400"
                      aria-hidden="true"
                    />
                  )}
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive
                        ? "text-indigo-600 dark:text-indigo-300"
                        : "text-slate-500 dark:text-slate-400"
                    }`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{category.getLabel(t)}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Right Content Area */}
        <div className="flex min-w-0 flex-1 flex-col bg-slate-50 dark:bg-slate-950">
          <div className="flex shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white/80 px-7 py-4 backdrop-blur-xs dark:border-slate-800 dark:bg-slate-900/70">
            <h3 className="truncate text-lg font-bold text-slate-900 dark:text-slate-50">
              {isSearching
                ? t.settingsModal.searchResultsTitle(searchQuery.trim())
                : activeCategoryDef?.getLabel(t)}
            </h3>

            <button
              type="button"
              onClick={onClose}
              aria-label={t.settingsModal.closeAria}
              className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto px-7 py-6">
            {resetMessage && (
              <div
                role="status"
                className="mb-4 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-950/50 dark:text-emerald-200"
              >
                {resetMessage}
              </div>
            )}
            <div className="mx-auto max-w-3xl">{renderContent()}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
