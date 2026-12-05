import ar from "./ar";
import en from "./en";

export type Language = "ar" | "en";
export type TranslationKey = keyof typeof ar;
export const dictionaries = { ar, en } as const;

export function t(language: Language, key: TranslationKey): string {
  return dictionaries[language][key];
}

export function getFaq(language: Language) {
  return [
    ["faqWhatQuestion", "faqWhatAnswer"],
    ["faqFreeQuestion", "faqFreeAnswer"],
    ["faqChildrenQuestion", "faqChildrenAnswer"],
    ["faqAudioQuestion", "faqAudioAnswer"],
    ["faqLanguagesQuestion", "faqLanguagesAnswer"],
    ["faqAccountQuestion", "faqAccountAnswer"],
    ["faqPrivacyQuestion", "faqPrivacyAnswer"],
  ].map(([question, answer]) => ({
    question: t(language, question as TranslationKey),
    answer: t(language, answer as TranslationKey),
  }));
}
