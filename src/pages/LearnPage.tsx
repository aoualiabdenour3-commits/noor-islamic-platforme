import { useEffect, useState } from "react";
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Clock3,
  Heart,
  Lightbulb,
  Share2,
} from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { duas, knowledge, stories } from "../data/content";
import { readStorage, writeStorage } from "../services/storage";
import { useLanguage } from "../i18n/LanguageContext";
import { useAuth } from "../contexts/AuthContext";
import { recordNoorActivity } from "../services/backend/activity";
import { getLocalDate } from "../services/prayer";

type LearnTab = "stories" | "duas" | "knowledge";
type AdhkarCategory = "morning" | "evening" | "after-prayer" | "sleep" | "food" | "home" | "mosque";
type ReflectionResult = { selected: number; correct: boolean };
type DailyAdhkarProgress = { counts: Record<string, number>; completed: string[] };

const ADHKAR_DAILY_PROGRESS_KEY = "noor.adhkarDailyProgress";
const ADHKAR_FAVORITES_KEY = "noor.adhkarFavorites";
const REFLECTION_RESULTS_KEY = "noor.learningReflectionResults";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getLocalDay() {
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  return getLocalDate(new Date(), timezone);
}

function readDailyProgress(): Record<string, DailyAdhkarProgress> {
  const value = readStorage<unknown>(ADHKAR_DAILY_PROGRESS_KEY, {});
  if (!isRecord(value)) return {};
  return Object.fromEntries(
    Object.entries(value).flatMap(([day, progress]) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !isRecord(progress)) return [];
      const counts = isRecord(progress.counts)
        ? Object.fromEntries(
            Object.entries(progress.counts).filter(
              (entry): entry is [string, number] =>
                typeof entry[1] === "number" && Number.isInteger(entry[1]) && entry[1] >= 0,
            ),
          )
        : {};
      const completed = Array.isArray(progress.completed)
        ? progress.completed.filter((id): id is string => typeof id === "string")
        : [];
      return [[day, { counts, completed }]];
    }),
  );
}

function readCountTotals(): Record<string, number> {
  const value = readStorage<unknown>("noor.adhkarProgress", {});
  if (!isRecord(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, number] =>
        typeof entry[1] === "number" && Number.isInteger(entry[1]) && entry[1] >= 0,
    ),
  );
}

function readAdhkarFavorites(): string[] {
  const value = readStorage<unknown>(ADHKAR_FAVORITES_KEY, []);
  return Array.isArray(value)
    ? [...new Set(value.filter((id): id is string => typeof id === "string"))]
    : [];
}

function readReflectionResults(): Record<string, ReflectionResult> {
  const value = readStorage<unknown>(REFLECTION_RESULTS_KEY, {});
  if (!isRecord(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter(([, result]) => {
      if (!isRecord(result)) return false;
      return Number.isInteger(result.selected) && typeof result.correct === "boolean";
    }),
  ) as Record<string, ReflectionResult>;
}

export default function LearnPage() {
  const [params, setParams] = useSearchParams();
  const requested = params.get("tab");
  const [tab, setTab] = useState<LearnTab>(
    requested === "duas" || requested === "knowledge" ? requested : "stories",
  );
  const [expanded, setExpanded] = useState<string | null>(stories[0].id);
  const [adhkarCategory, setAdhkarCategory] = useState<AdhkarCategory>("morning");
  const [duaQuery, setDuaQuery] = useState("");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [counts, setCounts] = useState<Record<string, number>>(readCountTotals);
  const [dailyProgress, setDailyProgress] =
    useState<Record<string, DailyAdhkarProgress>>(readDailyProgress);
  const [adhkarFavorites, setAdhkarFavorites] = useState<string[]>(readAdhkarFavorites);
  const [localDay, setLocalDay] = useState(getLocalDay);
  const [duaMessage, setDuaMessage] = useState("");
  const [reflectionResults, setReflectionResults] =
    useState<Record<string, ReflectionResult>>(readReflectionResults);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>(() =>
    Object.fromEntries(
      Object.entries(readReflectionResults()).map(([storyId, result]) => [
        storyId,
        result.selected,
      ]),
    ),
  );
  const [quizChecked, setQuizChecked] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(Object.keys(readReflectionResults()).map((storyId) => [storyId, true])),
  );
  const [reviewMissedOnly, setReviewMissedOnly] = useState(false);
  const [storyQuery, setStoryQuery] = useState("");
  const { language } = useLanguage();
  const { user } = useAuth();
  const todayProgress = dailyProgress[localDay] ?? { counts: {}, completed: [] };
  const missedReflectionCount = Object.values(reflectionResults).filter(
    (result) => !result.correct,
  ).length;
  const checkedReflectionCount = Object.keys(reflectionResults).length;
  const correctReflectionCount = checkedReflectionCount - missedReflectionCount;
  const visibleStories = stories.filter((story) => {
    const term = storyQuery.trim().toLowerCase();
    const matchesSearch =
      !term ||
      `${story.title} ${story.label} ${story.intro} ${story.content}`.toLowerCase().includes(term);
    return matchesSearch && (!reviewMissedOnly || reflectionResults[story.id]?.correct === false);
  });
  const visibleDuas = duas.filter((dua) => {
    const term = duaQuery.trim().toLocaleLowerCase();
    const matchesSearch =
      !term ||
      `${dua.title} ${dua.arabic} ${dua.meaning} ${dua.source}`.toLocaleLowerCase().includes(term);
    const matchesCategory = favoritesOnly
      ? adhkarFavorites.includes(dua.id)
      : adhkarCategory === "morning"
        ? dua.id === "morning" || dua.id === "wake"
        : adhkarCategory === "evening"
          ? dua.id === "evening"
          : adhkarCategory === "after-prayer"
            ? dua.id === "after-prayer"
            : adhkarCategory === "sleep"
              ? dua.id === "sleep"
              : adhkarCategory === "food"
                ? dua.id === "before-food" || dua.id === "after-food"
                : adhkarCategory === "home"
                  ? dua.id === "enter-home" || dua.id === "leave-home"
                  : dua.id === "enter-mosque" || dua.id === "leave-mosque";
    return matchesSearch && matchesCategory;
  });

  useEffect(() => {
    const timer = window.setInterval(() => {
      const currentDay = getLocalDay();
      setLocalDay((previousDay) => (previousDay === currentDay ? previousDay : currentDay));
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  function selectTab(value: LearnTab) {
    setTab(value);
    setParams(value === "stories" ? {} : { tab: value });
  }

  function trackStory(storyId: string) {
    const recent = readStorage<string[]>("noor.recentStories", []);
    writeStorage(
      "noor.recentStories",
      [storyId, ...recent.filter((item) => item !== storyId)].slice(0, 10),
    );
  }

  function trackLesson(storyId: string) {
    const progress = readStorage<Record<string, number>>("noor.learningProgress", {});
    if (progress[storyId] >= 100) return;
    writeStorage("noor.learningProgress", { ...progress, [storyId]: 100 });
    if (user) {
      void recordNoorActivity("lesson_completed", `lesson:${storyId}`, {
        lessonId: storyId,
        completionMethod: "reflection_quiz",
      }).then(({ error }) => {
        if (error) console.error("Could not record completed lesson activity.", error.code);
      });
    }
  }

  function saveDailyProgress(next: DailyAdhkarProgress) {
    const updated = { ...dailyProgress, [localDay]: next };
    const retainedDays = Object.keys(updated).sort().slice(-31);
    const retained = Object.fromEntries(retainedDays.map((day) => [day, updated[day]]));
    setDailyProgress(retained);
    writeStorage(ADHKAR_DAILY_PROGRESS_KEY, retained);
  }

  function toggleAdhkarFavorite(duaId: string) {
    const next = adhkarFavorites.includes(duaId)
      ? adhkarFavorites.filter((id) => id !== duaId)
      : [...adhkarFavorites, duaId];
    setAdhkarFavorites(next);
    writeStorage(ADHKAR_FAVORITES_KEY, next);
  }

  function getDuaShareText(dua: (typeof duas)[number]) {
    return `${dua.title}\n${dua.arabic}\n${dua.meaning}\n${dua.source}`;
  }

  async function copyDua(dua: (typeof duas)[number]) {
    if (!navigator.clipboard?.writeText) {
      setDuaMessage(
        language === "ar"
          ? "النسخ غير متاح في هذا المتصفح."
          : "Copy is unavailable in this browser.",
      );
      return;
    }
    try {
      await navigator.clipboard.writeText(getDuaShareText(dua));
      setDuaMessage(language === "ar" ? "تم نسخ الدعاء مع مصدره." : "Dua and source copied.");
    } catch {
      setDuaMessage(
        language === "ar"
          ? "تعذر النسخ. تحقق من إذن المتصفح."
          : "Could not copy. Check browser permissions.",
      );
    }
  }

  async function shareDua(dua: (typeof duas)[number]) {
    if (!navigator.share) {
      await copyDua(dua);
      return;
    }
    try {
      await navigator.share({ title: dua.title, text: getDuaShareText(dua) });
      setDuaMessage(language === "ar" ? "تمت مشاركة الدعاء." : "Dua shared.");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setDuaMessage(language === "ar" ? "تعذرت مشاركة الدعاء." : "Could not share the dua.");
    }
  }

  return (
    <div className="page learn-page">
      <section className="page-heading">
        <div>
          <span className="eyebrow">تعلّم على وتيرتك</span>
          <h1>تعلم وتأمل</h1>
          <p>تذكيرات موثقة لحياة الإيمان، درس صغير في كل مرة.</p>
        </div>
        <div className="learn-heading-mark">✧</div>
      </section>
      <div
        className="learn-tabs"
        role="tablist"
        aria-label={language === "ar" ? "أقسام التعلم" : "Learning categories"}
      >
        <button
          role="tab"
          aria-selected={tab === "stories"}
          className={tab === "stories" ? "active" : ""}
          onClick={() => selectTab("stories")}
        >
          <BookOpen size={16} />
          قصص
        </button>
        <button
          role="tab"
          aria-selected={tab === "duas"}
          className={tab === "duas" ? "active" : ""}
          onClick={() => selectTab("duas")}
        >
          <Heart size={16} />
          أدعية يومية
        </button>
        <button
          role="tab"
          aria-selected={tab === "knowledge"}
          className={tab === "knowledge" ? "active" : ""}
          onClick={() => selectTab("knowledge")}
        >
          <Lightbulb size={16} />
          أساسيات
        </button>
      </div>
      {tab === "stories" && (
        <section className="story-grid">
          <label className="search-field story-search">
            <span>{language === "ar" ? "ابحث في القصص" : "Search stories"}</span>
            <input
              type="search"
              value={storyQuery}
              onChange={(event) => setStoryQuery(event.target.value)}
              placeholder={
                language === "ar" ? "ابحث عن نبي أو درس…" : "Search by prophet or lesson…"
              }
            />
          </label>
          <div className="learning-reflection-summary">
            <p aria-live="polite">
              {language === "ar"
                ? `التأملات المجابة: ${checkedReflectionCount} من ${stories.length} · الإجابات المناسبة: ${correctReflectionCount}`
                : `Reflections answered: ${checkedReflectionCount} of ${stories.length} · matching lessons: ${correctReflectionCount}`}
            </p>
            {missedReflectionCount > 0 && (
              <button
                type="button"
                className="button button--outline"
                aria-pressed={reviewMissedOnly}
                onClick={() => setReviewMissedOnly((current) => !current)}
              >
                {reviewMissedOnly
                  ? language === "ar"
                    ? "عرض كل القصص"
                    : "Show all stories"
                  : language === "ar"
                    ? `مراجعة ${missedReflectionCount} إجابة`
                    : `Review ${missedReflectionCount} missed`}
              </button>
            )}
          </div>
          {visibleStories.map((story) => {
            const isExpanded = expanded === story.id;
            return (
              <article className={`story-card ${isExpanded ? "expanded" : ""}`} key={story.id}>
                <button
                  className="story-card-toggle"
                  onClick={() => {
                    if (!isExpanded) trackStory(story.id);
                    setExpanded(isExpanded ? null : story.id);
                  }}
                  aria-expanded={isExpanded}
                >
                  <span className="story-icon" aria-hidden="true">
                    {story.icon}
                  </span>
                  <span className="story-card-title">
                    <small>{story.label}</small>
                    <strong>{story.title}</strong>
                  </span>
                  <span className="read-time">
                    <Clock3 size={13} />
                    {story.minutes} min
                  </span>
                  {isExpanded ? <ChevronUp size={17} /> : <ChevronDown size={17} />}
                </button>
                {isExpanded && (
                  <div className="story-content">
                    <p className="story-intro">{story.intro}</p>
                    <p>{story.content}</p>
                    <div className="lesson-box">
                      <strong>{language === "ar" ? "معنى للتأمل" : "A lesson to carry"}</strong>
                      <p>{story.lesson}</p>
                    </div>
                    <p className="source-note">
                      {language === "ar" ? "المصدر:" : "Source:"} {story.references}
                    </p>
                    <fieldset className="lesson-quiz">
                      <legend>{language === "ar" ? "اختبر فهمك" : "Quick reflection"}</legend>
                      <p>
                        {language === "ar"
                          ? "أي معنى ينسجم مع الدرس؟"
                          : "Which idea matches this lesson?"}
                      </p>
                      {[
                        story.lesson,
                        language === "ar"
                          ? "الاستكبار يمنع التوبة."
                          : "Pride makes repentance unnecessary.",
                        language === "ar"
                          ? "الابتلاء يعني انقطاع الرجاء."
                          : "Hardship means hope is gone.",
                      ].map((option, index) => (
                        <label key={index}>
                          <input
                            type="radio"
                            name={`quiz-${story.id}`}
                            checked={quizAnswers[story.id] === index}
                            onChange={() => {
                              setQuizAnswers((current) => ({ ...current, [story.id]: index }));
                              setQuizChecked((current) => ({ ...current, [story.id]: false }));
                            }}
                          />
                          {option}
                        </label>
                      ))}
                      <button
                        type="button"
                        className="button button--outline"
                        disabled={quizAnswers[story.id] === undefined}
                        onClick={() => {
                          const correct = quizAnswers[story.id] === 0;
                          setQuizChecked((current) => ({ ...current, [story.id]: true }));
                          const nextResults = {
                            ...reflectionResults,
                            [story.id]: { selected: quizAnswers[story.id] ?? 0, correct },
                          };
                          setReflectionResults(nextResults);
                          writeStorage(REFLECTION_RESULTS_KEY, nextResults);
                          if (correct) trackLesson(story.id);
                        }}
                      >
                        {language === "ar" ? "تحقق" : "Check answer"}
                      </button>
                      {quizChecked[story.id] && (
                        <p role="status">
                          {quizAnswers[story.id] === 0
                            ? language === "ar"
                              ? "إجابة موفقة."
                              : "That matches the lesson."
                            : language === "ar"
                              ? "راجع خلاصة الدرس والمصدر."
                              : "Review the lesson and its source."}
                        </p>
                      )}
                    </fieldset>
                  </div>
                )}
              </article>
            );
          })}
          {visibleStories.length === 0 && (
            <div className="empty-panel">
              {reviewMissedOnly
                ? language === "ar"
                  ? "لا توجد إجابات فائتة للمراجعة."
                  : "There are no missed reflections to review."
                : language === "ar"
                  ? "لا توجد قصص مطابقة."
                  : "No matching stories."}
            </div>
          )}
          <p className="content-note">
            These are brief summaries of Quranic accounts, not full Seerah narratives. References
            are provided so you can read the original passages.
          </p>
        </section>
      )}
      {tab === "duas" && (
        <section className="dua-list">
          <div
            className="adhkar-categories"
            role="group"
            aria-label={language === "ar" ? "تصنيف الأذكار والأدعية" : "Adhkar and dua categories"}
          >
            {(
              ["morning", "evening", "after-prayer", "sleep", "food", "home", "mosque"] as const
            ).map((category) => (
              <button
                key={category}
                type="button"
                aria-pressed={adhkarCategory === category}
                className={adhkarCategory === category ? "active" : ""}
                onClick={() => setAdhkarCategory(category)}
              >
                {language === "ar"
                  ? {
                      morning: "الصباح",
                      evening: "المساء",
                      "after-prayer": "بعد الصلاة",
                      sleep: "النوم",
                      food: "الطعام",
                      home: "المنزل",
                      mosque: "المسجد",
                    }[category]
                  : {
                      morning: "Morning",
                      evening: "Evening",
                      "after-prayer": "After prayer",
                      sleep: "Before sleep",
                      food: "Food and drink",
                      home: "At home",
                      mosque: "At the mosque",
                    }[category]}
              </button>
            ))}
            <button
              type="button"
              className={favoritesOnly ? "active" : ""}
              aria-pressed={favoritesOnly}
              onClick={() => setFavoritesOnly((current) => !current)}
            >
              <Heart size={14} />
              {language === "ar" ? "المفضلة" : "Favorites"}
            </button>
          </div>
          <label className="search-field story-search dua-search">
            <span>{language === "ar" ? "ابحث في النص والمصدر" : "Search text and sources"}</span>
            <input
              type="search"
              value={duaQuery}
              onChange={(event) => setDuaQuery(event.target.value)}
              placeholder={language === "ar" ? "ابحث عن ذكر أو دعاء…" : "Search adhkar or duas…"}
            />
          </label>
          <p className="adhkar-daily-summary" aria-live="polite">
            {language === "ar"
              ? `${todayProgress.completed.length} مكتمل اليوم · ${Object.values(todayProgress.counts).reduce((sum, count) => sum + count, 0)} تكرار اليوم`
              : `${todayProgress.completed.length} completed today · ${Object.values(todayProgress.counts).reduce((sum, count) => sum + count, 0)} repetitions today`}
          </p>
          {duaMessage && (
            <p className="dua-status" role="status">
              {duaMessage}
            </p>
          )}
          {visibleDuas.map((dua) => {
            const isFavorite = adhkarFavorites.includes(dua.id);
            const isCompleted = todayProgress.completed.includes(dua.id);
            const dailyCount = todayProgress.counts[dua.id] ?? 0;
            return (
              <article className="dua-list-card" key={dua.id}>
                <div className="dua-list-top">
                  <span className="dua-number">
                    {String(duas.indexOf(dua) + 1).padStart(2, "0")}
                  </span>
                  <h2>{dua.title}</h2>
                  <button
                    type="button"
                    className={`dua-favorite${isFavorite ? " is-saved" : ""}`}
                    aria-label={
                      isFavorite
                        ? language === "ar"
                          ? `إزالة ${dua.title} من المفضلة`
                          : `Remove ${dua.title} from favorites`
                        : language === "ar"
                          ? `إضافة ${dua.title} إلى المفضلة`
                          : `Add ${dua.title} to favorites`
                    }
                    aria-pressed={isFavorite}
                    onClick={() => toggleAdhkarFavorite(dua.id)}
                  >
                    <Heart size={17} fill={isFavorite ? "currentColor" : "none"} />
                  </button>
                </div>
                <p className="dua-list-arabic" lang="ar" dir="rtl">
                  {dua.arabic}
                </p>
                <p className="dua-list-meaning">{dua.meaning}</p>
                <span className="source-note">{dua.source}</span>
                <button
                  type="button"
                  className="tasbih-button"
                  aria-label={
                    language === "ar"
                      ? `زيادة عداد اليوم لـ ${dua.title}`
                      : `Increment today's count for ${dua.title}`
                  }
                  onClick={() => {
                    const next = { ...counts, [dua.id]: (counts[dua.id] ?? 0) + 1 };
                    setCounts(next);
                    writeStorage("noor.adhkarProgress", next);
                    saveDailyProgress({
                      ...todayProgress,
                      counts: { ...todayProgress.counts, [dua.id]: dailyCount + 1 },
                    });
                    if (navigator.vibrate) navigator.vibrate(12);
                  }}
                >
                  <span aria-hidden="true">＋</span>
                  {language === "ar"
                    ? `اليوم ${dailyCount} · الإجمالي ${counts[dua.id] ?? 0}`
                    : `Today ${dailyCount} · total ${counts[dua.id] ?? 0}`}
                </button>
                <div className="dua-actions">
                  <button
                    type="button"
                    className="button button--outline"
                    onClick={() => void copyDua(dua)}
                  >
                    {language === "ar" ? "نسخ مع المصدر" : "Copy with source"}
                  </button>
                  <button
                    type="button"
                    className="button button--outline"
                    onClick={() => void shareDua(dua)}
                  >
                    <Share2 size={15} />
                    {language === "ar" ? "مشاركة" : "Share"}
                  </button>
                  <button
                    type="button"
                    className={`button button--outline dua-complete${isCompleted ? " is-complete" : ""}`}
                    aria-pressed={isCompleted}
                    onClick={() =>
                      saveDailyProgress({
                        ...todayProgress,
                        completed: isCompleted
                          ? todayProgress.completed.filter((id) => id !== dua.id)
                          : [...todayProgress.completed, dua.id],
                      })
                    }
                  >
                    <Check size={15} />
                    {isCompleted
                      ? language === "ar"
                        ? "مكتمل اليوم"
                        : "Completed today"
                      : language === "ar"
                        ? "تم اليوم"
                        : "Mark done today"}
                  </button>
                </div>
              </article>
            );
          })}
          {visibleDuas.length === 0 && (
            <div className="empty-panel">
              {language === "ar" ? "لا توجد أدعية مطابقة." : "No matching duas or adhkar."}
            </div>
          )}
          <p className="content-note">
            {language === "ar"
              ? "النصوص المعروضة من مجموعة نور الحالية مع مراجعها كما سُجلت؛ قد يختلف الترقيم بحسب الطبعة. المفضلة والعدادات محفوظة على هذا الجهاز."
              : "Items and references are shown as recorded in Noor's current collection; numbering can vary by edition. Favorites and counters are stored on this device."}
          </p>
        </section>
      )}
      {tab === "knowledge" && (
        <section className="knowledge-grid">
          {knowledge.map((item, index) => (
            <article className="knowledge-card" key={item.title}>
              <span className="knowledge-number">{String(index + 1).padStart(2, "0")}</span>
              <h2>{item.title}</h2>
              <p>{item.text}</p>
              <span className="source-note">{item.source}</span>
            </article>
          ))}
          <p className="content-note">
            These brief introductions are not a substitute for scholarly guidance. Details of
            practice may differ across schools of thought.
          </p>
        </section>
      )}
    </div>
  );
}
