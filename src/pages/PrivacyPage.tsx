import { Link } from "react-router-dom";
import LanguageToggle from "../components/LanguageToggle";
import { useLanguage } from "../i18n/LanguageContext";
import type { TranslationKey } from "../i18n";

const storedItems: Array<{ key: string; label: TranslationKey }> = [
  { key: "noor.language", label: "privacyNoorLanguage" },
  { key: "noor.darkMode", label: "privacyDarkMode" },
  { key: "noor.displayName", label: "privacyDisplayName" },
  { key: "noor.bookmarks", label: "privacyBookmarks" },
  { key: "noor.progress", label: "privacyProgress" },
  { key: "noor.prayers", label: "privacyPrayers" },
  { key: "noor.favorites", label: "privacyFavorites" },
  { key: "noor.favoriteRecitations", label: "privacyFavoriteRecitations" },
  { key: "noor.fontSize", label: "privacyFontSize" },
  { key: "noor.audioResume", label: "privacyAudioResume" },
  { key: "noor.audioSpeed", label: "privacyAudioSpeed" },
  { key: "noor.prayerTimesCache", label: "privacyPrayerTimesCache" },
  { key: "noor.prayerLocation", label: "privacyPrayerLocation" },
  { key: "noor.prayerMethod", label: "privacyPrayerMethod" },
  { key: "noor.prayerAdjustments", label: "privacyPrayerAdjustments" },
  { key: "noor.wird", label: "privacyWird" },
  { key: "noor.showTranslation", label: "privacyShowTranslation" },
  { key: "noor.translationLanguage", label: "privacyTranslationLanguage" },
  { key: "noor.lineHeight", label: "privacyLineHeight" },
  { key: "noor.readerTheme", label: "privacyReaderTheme" },
  { key: "noor.prayerReminderSettings", label: "privacyReminderSettings" },
  { key: "noor.prayerReminded", label: "privacyReminderSettings" },
  { key: "noor.adhkarProgress", label: "privacyAdhkarProgress" },
  { key: "noor.adhkarDailyProgress", label: "privacyAdhkarDailyProgress" },
  { key: "noor.adhkarFavorites", label: "privacyAdhkarFavorites" },
  { key: "noor.learningReflectionResults", label: "privacyLearningReflectionResults" },
];

export default function PrivacyPage() {
  const { language, t } = useLanguage();
  return (
    <main className="privacy-page" lang={language} dir={language === "ar" ? "rtl" : "ltr"}>
      <header className="privacy-header">
        <Link className="privacy-brand" to="/" aria-label={t("landingBrandLabel")}>
          <img src="/noor-logo.png" width="40" height="40" alt="" />
          <span>نور</span>
        </Link>
        <LanguageToggle />
      </header>
      <article className="privacy-content">
        <span className="eyebrow">{t("privacyPageTitle")}</span>
        <h1>{t("privacyTitle")}</h1>
        <p>{t("privacyIntro")}</p>

        <section>
          <h2>{t("privacyStoredTitle")}</h2>
          <p>{t("privacyStoredIntro")}</p>
          <ul className="privacy-storage-list">
            {storedItems.map(({ key, label }) => (
              <li key={key}>
                <code dir="ltr">{key}</code>
                <span>{t(label)}</span>
              </li>
            ))}
          </ul>
          <p>{t("privacyDataControl")}</p>
          <p>{t("privacyOfflineContent")}</p>
          <p>{t("privacyAccountStorage")}</p>
        </section>

        <section>
          <h2>{t("privacyExternalTitle")}</h2>
          <p>
            {t("privacyQuranSource")
              .split(/(Quran\.com|MP3Quran\.net)/g)
              .map((part, i) => (
                <span key={i}>
                  {part === "Quran.com" ? (
                    <a
                      href="https://quran.com/developers"
                      target="_blank"
                      rel="noreferrer"
                      lang="en"
                    >
                      Quran.com
                    </a>
                  ) : part === "MP3Quran.net" ? (
                    <a
                      href="https://www.mp3quran.net/eng"
                      target="_blank"
                      rel="noreferrer"
                      lang="en"
                    >
                      MP3Quran.net
                    </a>
                  ) : (
                    part
                  )}
                </span>
              ))}
          </p>
          <p>
            {t("privacyPrayerSource")
              .split("AlAdhan")
              .map((part, i) => (
                <span key={i}>
                  {part}
                  {i === 0 && <bdi lang="en">AlAdhan</bdi>}
                </span>
              ))}
          </p>
          <p>{t("privacyNoAnalytics")}</p>
          <p>{t("privacyAI")}</p>
        </section>

        <Link className="button button--green privacy-back" to="/">
          {t("privacyBack")}
        </Link>
      </article>
    </main>
  );
}
