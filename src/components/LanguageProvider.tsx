"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import type { CountryMeta, Language } from "@/lib/types";

interface LanguageContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  countryName: (meta: CountryMeta) => string;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: "en",
  setLang: () => {},
  countryName: (meta) => meta.name,
});

const STORAGE_KEY = "bemereja_lang";

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>("en");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "am" || saved === "en") {
        setLangState(saved);
      }
    } catch {
      // ignore storage access errors
    }
  }, []);

  const setLang = (next: Language) => {
    setLangState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore storage access errors
    }
  };

  const countryName = (meta: CountryMeta) =>
    lang === "am" && meta.amharic ? meta.amharic : meta.name;

  return (
    <LanguageContext.Provider value={{ lang, setLang, countryName }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
