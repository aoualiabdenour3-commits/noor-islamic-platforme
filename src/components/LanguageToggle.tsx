import { useLanguage } from "../i18n/LanguageContext";

export default function LanguageToggle({ className = "language-toggle" }: { className?: string }) {
  const { language, setLanguage, t } = useLanguage();
  const nextLanguage = language === "ar" ? "en" : "ar";
  return (
    <button
      className={className}
      type="button"
      onClick={() => setLanguage(nextLanguage)}
      aria-label={t("languageSwitchLabel")}
    >
      {t("languageSwitch")}
    </button>
  );
}
