import { createContext, createElement, useContext, useEffect, type ReactNode } from "react";
import { en } from "./en";
import { es, type TranslationDictionary } from "./es";

export type LanguageId = "es" | "en";

export const SUPPORTED_LANGUAGES: { id: LanguageId; label: string }[] = [
  { id: "es", label: "Español" },
  { id: "en", label: "English" },
];

const DICTIONARIES: Record<LanguageId, TranslationDictionary> = {
  es,
  en,
};

interface I18nContextValue {
  language: LanguageId;
  t: TranslationDictionary;
}

const I18nContext = createContext<I18nContextValue>({
  language: "es",
  t: es,
});

interface I18nProviderProps {
  language: LanguageId;
  children: ReactNode;
}

export function I18nProvider({ language, children }: I18nProviderProps) {
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const value: I18nContextValue = {
    language,
    t: DICTIONARIES[language] ?? es,
  };

  return createElement(I18nContext.Provider, { value }, children);
}

export function useTranslation(): I18nContextValue {
  return useContext(I18nContext);
}

export type { TranslationDictionary };
