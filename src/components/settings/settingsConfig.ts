import {
  Info,
  Palette,
  Settings,
  SlidersHorizontal,
  type LucideIcon,
} from "lucide-react";
import type { TranslationDictionary } from "../../i18n";

export type SettingsCategoryId = "general" | "appearance" | "rendering" | "about";

export interface SettingsCategoryDef {
  id: SettingsCategoryId;
  icon: LucideIcon;
  getLabel: (t: TranslationDictionary) => string;
}

export const SETTINGS_CATEGORIES: SettingsCategoryDef[] = [
  {
    id: "general",
    icon: Settings,
    getLabel: (t) => t.settingsModal.categories.general,
  },
  {
    id: "appearance",
    icon: Palette,
    getLabel: (t) => t.settingsModal.categories.appearance,
  },
  {
    id: "rendering",
    icon: SlidersHorizontal,
    getLabel: (t) => t.settingsModal.categories.rendering,
  },
  {
    id: "about",
    icon: Info,
    getLabel: (t) => t.settingsModal.categories.about,
  },
];

export type SearchableSettingItemId =
  | "language"
  | "startupBehavior"
  | "theme"
  | "advancedMode"
  | "aboutUpdates"
  | "aboutInfo"
  | "aboutGithub"
  | "aboutOpenSource";

export interface SearchableSettingEntry {
  id: SearchableSettingItemId;
  category: SettingsCategoryId;
  getText: (t: TranslationDictionary) => string;
}

export const SEARCHABLE_SETTINGS: SearchableSettingEntry[] = [
  {
    id: "language",
    category: "general",
    getText: (t) =>
      `${t.settingsModal.general.languageTitle} ${t.settingsModal.general.languageDescription} ${t.settingsModal.general.languageKeywords}`,
  },
  {
    id: "startupBehavior",
    category: "general",
    getText: (t) =>
      `${t.settingsModal.general.startupTitle} ${t.settingsModal.general.startupDescription} ${t.settingsModal.general.startupResume} ${t.settingsModal.general.startupFresh} ${t.settingsModal.general.startupKeywords}`,
  },
  {
    id: "theme",
    category: "appearance",
    getText: (t) =>
      `${t.settingsModal.appearance.themeTitle} ${t.settingsModal.appearance.themeDescription} ${t.settingsModal.appearance.themeLight} ${t.settingsModal.appearance.themeDark} ${t.settingsModal.appearance.themeKeywords}`,
  },
  {
    id: "advancedMode",
    category: "rendering",
    getText: (t) =>
      `${t.settingsModal.rendering.advancedTitle} ${t.settingsModal.rendering.advancedDescriptionOn} ${t.settingsModal.rendering.advancedDescriptionOff} ${t.settingsModal.rendering.advancedKeywords}`,
  },
  {
    id: "aboutInfo",
    category: "about",
    getText: (t) =>
      `${t.settingsModal.about.versionSection} ${t.settingsModal.about.copyKeywords}`,
  },
  {
    id: "aboutUpdates",
    category: "about",
    getText: (t) =>
      `${t.settingsModal.about.updatesTitle} ${t.settingsModal.about.autoUpdateTitle} ${t.settingsModal.about.whatsNewTitle} ${t.settingsModal.about.aboutKeywords}`,
  },
  {
    id: "aboutGithub",
    category: "about",
    getText: (t) =>
      `${t.settingsModal.about.starTitle} ${t.settingsModal.about.bugTitle} ${t.settingsModal.about.aboutKeywords}`,
  },
  {
    id: "aboutOpenSource",
    category: "about",
    getText: (t) =>
      `${t.settingsModal.about.openSourceSection} ${t.settingsModal.about.thirdPartyTitle} FFmpeg Tauri Lucide React Vite Tailwind Serde Tokio`,
  },
];
