import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  startTransition,
  type ReactNode,
} from "react";
import { readStorage, writeStorage } from "../services/storage";
import { t, type Language, type TranslationKey } from "./index";

type LanguageContextValue = {
  language: Language;
  setLanguage: (language: Language) => void;
  t: (key: TranslationKey) => string;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>("ar");
  const [loaded, setLoaded] = useState(false);
  const skipFirstWrite = useRef(true);
  const clearDataOnReload = useRef(false);

  useEffect(() => {
    try {
      clearDataOnReload.current = sessionStorage.getItem("noor.clear-data-on-reload") === "1";
    } catch {
      clearDataOnReload.current = false;
    }
    const saved = readStorage<Language>("noor.language", "ar");
    startTransition(() => {
      setLanguage(saved === "en" ? "en" : "ar");
      setLoaded(true);
    });
  }, []);

  useEffect(() => {
    if (!loaded) return;
    if (skipFirstWrite.current) {
      skipFirstWrite.current = false;
      if (clearDataOnReload.current) {
        clearDataOnReload.current = false;
        try {
          sessionStorage.removeItem("noor.clear-data-on-reload");
        } catch {
          /* Optional confirmation flag. */
        }
      }
      return;
    }
    if (!clearDataOnReload.current) writeStorage("noor.language", language);
  }, [language, loaded]);

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
  }, [language]);

  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      setLanguage,
      t: (key) => t(language, key),
    }),
    [language],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error("useLanguage must be used inside LanguageProvider");
  return context;
}
