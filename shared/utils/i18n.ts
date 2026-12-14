import i18n from "i18next";
import { initReactI18next } from "react-i18next";

import en from "../assets/locales/en/translation.json";
import om from "../assets/locales/om/translation.json";
import am from "../assets/locales/am/translation.json";

const SUPPORTED_LANGUAGES = ["en", "om", "am"] as const;
type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

function isSupportedLanguage(value: string | null): value is SupportedLanguage {
  return value !== null && (SUPPORTED_LANGUAGES as readonly string[]).includes(value);
}

function readSavedLanguage(): SupportedLanguage {
  try {
    const saved = localStorage.getItem("yeroomind-language");
    if (isSupportedLanguage(saved)) return saved;
  } catch {
    // Fall back to English when browser storage is unavailable.
  }
  return "en";
}

const initialLanguage = readSavedLanguage();

void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    om: { translation: om },
    am: { translation: am },
  },
  lng: initialLanguage,
  fallbackLng: "en",
  interpolation: {
    escapeValue: false,
  },
});

document.documentElement.lang = initialLanguage;
document.documentElement.dir = "ltr";

i18n.on("languageChanged", (language) => {
  document.documentElement.lang = language;
  document.documentElement.dir = "ltr";
});

export function changeAppLanguage(language: string): void {
  void i18n.changeLanguage(language);
  try {
    localStorage.setItem("yeroomind-language", language);
  } catch {
    // Language still updates for the active session.
  }
}

export default i18n;
