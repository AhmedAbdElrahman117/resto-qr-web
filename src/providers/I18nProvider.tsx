"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  detectInitialLanguage,
  getLanguageMeta,
  getLoadedBundle,
  loadLocaleBundle,
  saveLanguage
} from "@/i18n";
import type { LanguageMeta, Locale, LocaleBundle } from "@/i18n/types";

interface I18nContextValue {
  language: Locale;
  meta: LanguageMeta;
  bundle: LocaleBundle;
  ui: LocaleBundle["ui"];
  page: LocaleBundle["page"];
  auth: LocaleBundle["auth"];
  setLanguage: (lang: Locale, options?: { persist?: boolean }) => Promise<void>;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<Locale>("en");
  const [bundle, setBundle] = useState<LocaleBundle>(() => getLoadedBundle("en"));

  const applyDocumentLang = useCallback((lang: Locale) => {
    const meta = getLanguageMeta(lang);
    document.documentElement.lang = meta.code;
    document.documentElement.dir = meta.dir;
  }, []);

  const setLanguage = useCallback(
    async (nextLang: Locale, { persist = true }: { persist?: boolean } = {}) => {
      const loaded = await loadLocaleBundle(nextLang);
      setLanguageState(nextLang);
      setBundle(loaded);
      applyDocumentLang(nextLang);
      if (persist) {
        saveLanguage(nextLang);
      }
    },
    [applyDocumentLang]
  );

  useEffect(() => {
    const initial = detectInitialLanguage();
    if (initial !== "en") {
      void setLanguage(initial, { persist: false });
    } else {
      applyDocumentLang("en");
    }
  }, [applyDocumentLang, setLanguage]);

  const value = useMemo<I18nContextValue>(() => {
    const meta = getLanguageMeta(language);
    return {
      language,
      meta,
      bundle,
      ui: bundle.ui,
      page: bundle.page,
      auth: bundle.auth,
      setLanguage
    };
  }, [language, bundle, setLanguage]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error("useI18n must be used within an I18nProvider");
  }
  return ctx;
}
