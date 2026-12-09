import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownRight,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  Check,
  ChevronRight,
  Clock3,
  Headphones,
  Heart,
  MoonStar,
  Sparkles,
} from "lucide-react";
import { Link } from "react-router-dom";
import { duas, prayers, stories } from "../data/content";
import { getTodayPrayerMarks, useApp } from "../contexts/AppContext";
import { getSavedPrayerLocation } from "../services/prayer";
import {
  fetchDailyVerse,
  getDailyVerseTranslation,
  getLocalDateKey,
  type DailyVerseResult,
} from "../services/dailyVerse";
import { useLanguage } from "../i18n/LanguageContext";
import {
  countWirdProgress,
  getWirdStreak,
  readWird,
  WIRD_KEY,
  type WirdState,
} from "../services/wird";
import { readStorage, writeStorage } from "../services/storage";
import { useAuth } from "../contexts/AuthContext";

export default function HomePage() {
  const { t, language } = useLanguage();
  const { displayName, progress, chapters, chaptersError, prayerMarks, bookmarks, toggleBookmark } =
    useApp();
  const { user, isGuest } = useAuth();
  const prayerLocation = getSavedPrayerLocation();
  const [dailyVerse, setDailyVerse] = useState<DailyVerseResult | null>(null);
  const [dailyDate, setDailyDate] = useState(getLocalDateKey);
  const [wird, setWird] = useState<WirdState>(readWird);
  const wirdProgress = countWirdProgress(wird);
  const wirdPercent = Math.min(100, Math.round((wirdProgress / wird.goal) * 100));
  const recentStories = readStorage<string[]>("noor.recentStories", []);
  const story = stories.find((item) => item.id === recentStories[0]) ?? stories[2];
  const learningProgress = readStorage<Record<string, number>>("noor.learningProgress", {});
  const completedLessons = Object.values(learningProgress).filter((value) => value >= 100).length;
  const todayDua = duas[0];
  const date = useMemo(
    () =>
      new Intl.DateTimeFormat(language, { weekday: "long", month: "long", day: "numeric" }).format(
        new Date(`${dailyDate}T12:00:00`),
      ),
    [dailyDate, language],
  );
  const continueSurah = chapters.find((chapter) => chapter.id === progress.surahId);
  const completedPrayers = getTodayPrayerMarks(prayerMarks).length;
  const verseIsBookmarked = dailyVerse
    ? bookmarks.some((bookmark) => bookmark.key === dailyVerse.verse.verse_key)
    : false;

  useEffect(() => {
    let timer: number;
    const updateDate = () => {
      const currentDate = getLocalDateKey();
      setDailyDate((previousDate) => (previousDate === currentDate ? previousDate : currentDate));
    };
    const scheduleNextDay = () => {
      const now = new Date();
      const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      timer = window.setTimeout(
        () => {
          updateDate();
          scheduleNextDay();
        },
        Math.max(1000, nextMidnight.getTime() - now.getTime() + 100),
      );
    };
    const handleVisibility = () => {
      if (document.visibilityState === "visible") updateDate();
    };

    scheduleNextDay();
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  useEffect(() => {
    if (chapters.length === 0 && !chaptersError) return;
    let active = true;
    setDailyVerse(null);
    void fetchDailyVerse(chapters, dailyDate).then((result) => {
      if (active) setDailyVerse(result);
    });
    return () => {
      active = false;
    };
  }, [chapters, chaptersError, dailyDate]);

  return (
    <div className="page home-page">
      <section className="welcome-strip">
        <div>
          <span className="eyebrow">
            {date} <span className="dot-separator">·</span> {t("homeDateEyebrow")}
          </span>
          <h1>
            {displayName.trim()
              ? t("homeGreetingNamed").replace("{name}", displayName.trim())
              : t("homeGreeting")}
          </h1>
          <p>{t("homeDailyStep")}</p>
          {isGuest && <span className="guest-mode-badge">{t("guestModeLabel")}</span>}
        </div>
        <div className="welcome-mark" aria-hidden="true">
          <span>ن</span>
          <i>✦</i>
        </div>
      </section>

      <section className="hero-card">
        <div className="hero-pattern" aria-hidden="true" />
        <div className="hero-copy">
          <span className="hero-kicker">
            <Sparkles size={14} /> {t("homeDailyVerse")}
          </span>
          {dailyVerse ? (
            <div key={dailyVerse.date} className="daily-verse-content">
              <p className="hero-arabic" lang="ar" dir="rtl">
                {dailyVerse.verse.text_uthmani}
              </p>
              <p className="hero-translation" lang="en" dir="ltr">
                {getDailyVerseTranslation(dailyVerse.verse)}
              </p>
              <span className="hero-reference">
                {t("homeSurahReference")
                  .replace(
                    "{name}",
                    language === "ar" ? dailyVerse.surahNameArabic : dailyVerse.surahNameEnglish,
                  )
                  .replace("{chapter}", String(dailyVerse.chapterId))
                  .replace("{verse}", String(dailyVerse.verseNumber))}
              </span>
              {dailyVerse.isFallback && (
                <span className="hero-fallback" role="status">
                  {t("homeVerseFallback")}
                </span>
              )}
            </div>
          ) : (
            <div className="skeleton-line" />
          )}
          <div className="hero-actions">
            <Link
              className="hero-link"
              to={
                dailyVerse
                  ? `/quran/${dailyVerse.chapterId}?verse=${dailyVerse.verseNumber}`
                  : "/quran"
              }
            >
              {t("homeReadSurah")} <ArrowRight size={15} />
            </Link>
            {user && dailyVerse && (
              <button
                type="button"
                className={`hero-bookmark${verseIsBookmarked ? " is-saved" : ""}`}
                aria-label={verseIsBookmarked ? t("homeVerseUnbookmark") : t("homeVerseBookmark")}
                aria-pressed={verseIsBookmarked}
                onClick={() =>
                  toggleBookmark({
                    key: dailyVerse.verse.verse_key,
                    arabic: dailyVerse.verse.text_uthmani,
                    translation: getDailyVerseTranslation(dailyVerse.verse),
                    surahName: dailyVerse.surahNameArabic,
                  })
                }
              >
                {verseIsBookmarked ? <BookmarkCheck size={17} /> : <Bookmark size={17} />}
                <span>{verseIsBookmarked ? t("homeVerseBookmarked") : t("homeVerseBookmark")}</span>
              </button>
            )}
          </div>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="art-sun" />
          <div className="art-dome">
            <span />
          </div>
          <div className="art-minaret art-minaret--one" />
          <div className="art-minaret art-minaret--two" />
          <div className="art-hill" />
          <span className="art-star art-star--one">✧</span>
          <span className="art-star art-star--two">✦</span>
        </div>
      </section>

      <section className="continue-reading-section">
        <div className="home-section-heading continue-reading-heading">
          <div>
            <span className="eyebrow">{t("homeContinue")}</span>
            <h2>{t("homeContinueReading")}</h2>
          </div>
          <Link className="text-link" to={`/quran/${progress.surahId}`}>
            {t("homeContinueReading")} <ArrowRight size={15} />
          </Link>
        </div>
        <Link to={`/quran/${progress.surahId}`} className="feature-card continue-card">
          <div className="card-icon card-icon--green">
            <BookOpen size={19} />
          </div>
          <div className="continue-card-copy">
            <span className="eyebrow">{t("homeContinue")}</span>
            <h3>{continueSurah?.name_arabic ?? t("homeContinueReading")}</h3>
            <p>{t("homeCurrentVerse").replace("{verse}", String(progress.verse))}</p>
            <div className="reading-progress">
              <span
                style={{
                  width: `${Math.min(100, Math.round((progress.verse / (continueSurah?.verses_count ?? 1)) * 100))}%`,
                }}
              />
            </div>
          </div>
          <span className="card-action">
            {t("homeContinueReading")} <ArrowRight size={15} />
          </span>
        </Link>
      </section>

      <div className="home-section-heading">
        <div>
          <span className="eyebrow">{t("homeDailyHabit")}</span>
          <h2>{t("homeSmallStep")}</h2>
        </div>
        <Link className="text-link" to="/prayer">
          {t("homeSeeYourDay")} <ArrowRight size={15} />
        </Link>
      </div>
      <section className="wird-card" aria-labelledby="wird-heading">
        <div
          className="wird-ring"
          role="img"
          aria-label={`${wirdPercent}% ${language === "ar" ? "من الورد اليومي" : "of today's wird goal"}`}
        >
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <circle className="wird-ring-track" cx="50" cy="50" r="43" />
            <circle
              className="wird-ring-value"
              cx="50"
              cy="50"
              r="43"
              style={{ strokeDashoffset: `${270 - (270 * wirdPercent) / 100}px` }}
            />
          </svg>
          <strong>{wirdPercent}%</strong>
        </div>
        <div className="wird-copy">
          <span className="eyebrow">{language === "ar" ? "وردك اليومي" : "Daily wird"}</span>
          <h2 id="wird-heading">
            {language === "ar" ? "خطوة هادئة كل يوم" : "A gentle daily rhythm"}
          </h2>
          <p>
            {language === "ar"
              ? `${wirdProgress} من ${wird.goal} ${wird.unit === "verses" ? "آيات" : "صفحات"} · سلسلة ${getWirdStreak(wird)} يومًا`
              : `${wirdProgress} of ${wird.goal} ${wird.unit} · ${getWirdStreak(wird)} day streak`}
          </p>
          <p className="wird-gentle">
            {language === "ar"
              ? "إن فاتك يوم، ابدأ من جديد برفق."
              : "If you miss a day, simply begin again."}
          </p>
        </div>
        <label className="wird-goal">
          {language === "ar" ? "هدفي" : "Goal"}
          <input
            aria-label={language === "ar" ? "الهدف اليومي" : "Daily goal"}
            type="number"
            min="1"
            max="999"
            value={wird.goal}
            onChange={(event) => {
              const next = { ...wird, goal: Math.max(1, Number(event.target.value) || 1) };
              setWird(next);
              writeStorage(WIRD_KEY, next);
            }}
          />
          <select
            aria-label={language === "ar" ? "وحدة الورد" : "Wird unit"}
            value={wird.unit}
            onChange={(event) => {
              const next = { ...wird, unit: event.target.value as WirdState["unit"] };
              setWird(next);
              writeStorage(WIRD_KEY, next);
            }}
          >
            <option value="verses">{language === "ar" ? "آيات" : "Verses"}</option>
            <option value="pages">{language === "ar" ? "صفحات" : "Pages"}</option>
          </select>
        </label>
      </section>
      <section className="home-explore-section">
        <div className="home-section-heading home-explore-heading">
          <div>
            <span className="eyebrow">{t("homeForYou")}</span>
            <h2>{t("homeExploreSections")}</h2>
          </div>
        </div>
        <div className="dashboard-grid">
          <Link to="/prayer" className="feature-card prayer-preview">
            <div className="card-topline">
              <div className="card-icon card-icon--gold">
                <MoonStar size={19} />
              </div>
              <span className="demo-pill">{t("homePrayerByLocation")}</span>
            </div>
            <span className="eyebrow">{t("homeYourPrayers")}</span>
            <h3>{t("homeTodayOfFive").replace("{count}", String(completedPrayers))}</h3>
            <div className="prayer-mini-row">
              {prayers.map((name) => (
                <span key={name}>
                  {language === "ar"
                    ? { Fajr: "ف", Dhuhr: "ظ", Asr: "ع", Maghrib: "م", Isha: "ع" }[name]
                    : name[0]}
                </span>
              ))}
            </div>
            <p>AlAdhan · {prayerLocation.name}</p>
          </Link>
          <Link to="/recitations" className="feature-card recitation-card">
            <div className="card-icon card-icon--cream">
              <Headphones size={19} />
            </div>
            <span className="eyebrow">{t("homeAudioMoment")}</span>
            <h3>{t("homeAudioMoment")}</h3>
            <p>{t("homeExploreReciters")}</p>
            <span className="card-action">
              {t("homeBrowseRecitations")} <ArrowRight size={15} />
            </span>
          </Link>
          <Link to="/learn" className="feature-card learn-preview">
            <div className="card-topline">
              <div className="card-icon card-icon--peach">
                <Heart size={19} />
              </div>
              <span className="read-time">
                <Clock3 size={13} /> {story.minutes} دقائق
              </span>
            </div>
            <span className="eyebrow">{t("homeStoryReflect")}</span>
            <h3>{story.title}</h3>
            <p>
              {story.label}
              {completedLessons > 0
                ? ` · ${completedLessons} ${language === "ar" ? "درس مكتمل" : "lesson(s) completed"}`
                : ""}
            </p>
            <span className="card-action">
              {t("homeReadStory")} <ArrowRight size={15} />
            </span>
          </Link>
        </div>
      </section>

      <section className="home-bottom-grid">
        <article className="dua-card">
          <div className="section-card-heading">
            <div>
              <span className="eyebrow">{t("homeWordsToKeep")}</span>
              <h2>{todayDua.title}</h2>
            </div>
            <Link to="/learn?tab=duas" className="round-arrow" aria-label={t("homeAllDuas")}>
              <ArrowDownRight size={17} />
            </Link>
          </div>
          <p className="dua-arabic" lang="ar" dir="rtl">
            {todayDua.arabic}
          </p>
          <p className="dua-meaning">{todayDua.meaning}</p>
          <span className="source-note">{todayDua.source}</span>
        </article>
        <article className="quick-links-card">
          <span className="eyebrow">{t("homeForYou")}</span>
          <h2>{t("homeStartHere")}</h2>
          <Link to="/quran" className="quick-link">
            <span className="quick-icon">
              <BookOpen size={17} />
            </span>
            <span>
              <strong>{t("homeOpenQuran")}</strong>
              <small>{t("homeExploreSurahs")}</small>
            </span>
            <ChevronRight size={17} />
          </Link>
          <Link to="/prayer" className="quick-link">
            <span className="quick-icon quick-icon--sand">
              <Check size={17} />
            </span>
            <span>
              <strong>{t("homeMarkPrayer")}</strong>
              <small>{t("homeKeepSteady")}</small>
            </span>
            <ChevronRight size={17} />
          </Link>
          <Link to="/learn" className="quick-link">
            <span className="quick-icon quick-icon--rose">
              <Heart size={17} />
            </span>
            <span>
              <strong>{t("homeLearnSomething")}</strong>
              <small>{t("homeStoriesDuasBasics")}</small>
            </span>
            <ChevronRight size={17} />
          </Link>
        </article>
      </section>
      <p className="quiet-note">{t("homeGentleReminder")}</p>
    </div>
  );
}
