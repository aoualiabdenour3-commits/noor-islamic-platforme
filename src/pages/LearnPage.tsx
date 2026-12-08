import { useState } from "react";
import { BookOpen, ChevronDown, ChevronUp, Clock3, Heart, Lightbulb } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { duas, knowledge, stories } from "../data/content";
import { readStorage, writeStorage } from "../services/storage";
import { useLanguage } from "../i18n/LanguageContext";
import { useAuth } from "../contexts/AuthContext";
import { recordNoorActivity } from "../services/backend/activity";

type LearnTab = "stories" | "duas" | "knowledge";

export default function LearnPage() {
  const [params, setParams] = useSearchParams();
  const requested = params.get("tab");
  const [tab, setTab] = useState<LearnTab>(
    requested === "duas" || requested === "knowledge" ? requested : "stories",
  );
  const [expanded, setExpanded] = useState<string | null>(stories[0].id);
  const [adhkarCategory, setAdhkarCategory] = useState<
    "morning" | "evening" | "after-prayer" | "sleep"
  >("morning");
  const [counts, setCounts] = useState<Record<string, number>>(() =>
    readStorage("noor.adhkarProgress", {}),
  );
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [quizChecked, setQuizChecked] = useState<Record<string, boolean>>({});
  const [storyQuery, setStoryQuery] = useState("");
  const { language } = useLanguage();
  const { user } = useAuth();
  const visibleStories = stories.filter((story) => {
    const term = storyQuery.trim().toLowerCase();
    if (!term) return true;
    return `${story.title} ${story.label} ${story.intro} ${story.content}`
      .toLowerCase()
      .includes(term);
  });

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
                          setQuizChecked((current) => ({ ...current, [story.id]: true }));
                          if (quizAnswers[story.id] === 0) trackLesson(story.id);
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
              {language === "ar" ? "لا توجد قصص مطابقة." : "No matching stories."}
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
          <div className="adhkar-categories" role="group" aria-label="تصنيف الأذكار">
            {(["morning", "evening", "after-prayer", "sleep"] as const).map((category) => (
              <button
                key={category}
                type="button"
                aria-pressed={adhkarCategory === category}
                className={adhkarCategory === category ? "active" : ""}
                onClick={() => setAdhkarCategory(category)}
              >
                {
                  {
                    morning: "الصباح",
                    evening: "المساء",
                    "after-prayer": "بعد الصلاة",
                    sleep: "النوم",
                  }[category]
                }
              </button>
            ))}
          </div>
          {duas
            .filter((dua) =>
              adhkarCategory === "morning"
                ? dua.id === "morning" || dua.id === "wake"
                : adhkarCategory === "evening"
                  ? dua.id === "evening"
                  : adhkarCategory === "after-prayer"
                    ? dua.id === "after-prayer"
                    : dua.id === "sleep",
            )
            .map((dua) => (
              <article className="dua-list-card" key={dua.id}>
                <div className="dua-list-top">
                  <span className="dua-number">
                    {String(duas.indexOf(dua) + 1).padStart(2, "0")}
                  </span>
                  <h2>{dua.title}</h2>
                </div>
                <p className="dua-list-arabic" lang="ar" dir="rtl">
                  {dua.arabic}
                </p>
                <p className="dua-list-meaning">{dua.meaning}</p>
                <span className="source-note">{dua.source}</span>
                <button
                  type="button"
                  className="tasbih-button"
                  aria-label={`زيادة عداد ${dua.title}`}
                  onClick={() => {
                    const next = { ...counts, [dua.id]: (counts[dua.id] ?? 0) + 1 };
                    setCounts(next);
                    writeStorage("noor.adhkarProgress", next);
                    if (navigator.vibrate) navigator.vibrate(12);
                  }}
                >
                  <span aria-hidden="true">＋</span>
                  {language === "ar"
                    ? `التكرار ${counts[dua.id] ?? 0}`
                    : `Count ${counts[dua.id] ?? 0}`}
                </button>
              </article>
            ))}
          <p className="content-note">
            Hadith references use the commonly cited collection numbering. Numbering can vary by
            edition.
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
