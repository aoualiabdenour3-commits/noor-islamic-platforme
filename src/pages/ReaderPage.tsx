import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, BookOpen, Headphones, Minus, Plus } from "lucide-react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import PageFlip from "../components/PageFlip";
import { useApp } from "../contexts/AppContext";
import type { Verse } from "../types";
import { isChapterOffline } from "../services/quranOffline";
import { cleanTranslation, fetchChapterVerses } from "../services/quran";
import { readStorage, writeStorage } from "../services/storage";
import { useAuth } from "../contexts/AuthContext";
import { recordNoorActivity } from "../services/backend/activity";
import { countWirdProgress, markWirdItem as addWirdItem, readWird } from "../services/wird";

export default function ReaderPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const surahId = Number(id);
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    chapters,
    bookmarks,
    toggleBookmark,
    progress,
    saveProgress,
    fontSize,
    setFontSize,
    language,
  } = useApp();
  const [verses, setVerses] = useState<Verse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [offlineAvailable, setOfflineAvailable] = useState(false);
  const [showTranslation, setShowTranslation] = useState(() =>
    readStorage("noor.showTranslation", true),
  );
  const [translationLanguage, setTranslationLanguage] = useState<"en" | "fr">(() =>
    readStorage("noor.translationLanguage", "en"),
  );
  const [lineHeight, setLineHeight] = useState(() => readStorage("noor.lineHeight", 2.2));
  const [readerTheme, setReaderTheme] = useState(() =>
    readStorage<"light" | "sepia" | "dark">("noor.readerTheme", "light"),
  );
  const [selectedVerse, setSelectedVerse] = useState<Verse | null>(null);
  const [bookmarkCollection, setBookmarkCollection] = useState("");
  const [bookmarkNote, setBookmarkNote] = useState("");
  const chapter = chapters.find((item) => item.id === surahId);
  const mushafPages = useMemo(() => {
    const groups = new Map<number, Verse[]>();
    for (const verse of verses) {
      const pageNumber = verse.page_number ?? Math.floor((verse.verse_number - 1) / 8) + 1;
      groups.set(pageNumber, [...(groups.get(pageNumber) ?? []), verse]);
    }
    return [...groups.entries()].sort(([a], [b]) => a - b);
  }, [verses]);
  const requestedVerse =
    Number(searchParams.get("verse")) || (progress.surahId === surahId ? progress.verse : 1);
  const initialPage = Math.max(
    0,
    mushafPages.findIndex(([, pageVerses]) =>
      pageVerses.some((verse) => verse.verse_number >= requestedVerse),
    ),
  );

  useEffect(() => {
    if (!Number.isInteger(surahId) || surahId < 1 || surahId > 114) {
      setLoading(false);
      setError("That Surah number is not valid.");
      return;
    }
    let active = true;
    setLoading(true);
    setError("");
    fetchChapterVerses(surahId, translationLanguage)
      .then((data) => {
        if (!active) return;
        setVerses(data);
      })
      .catch(() => {
        if (active)
          setError(
            "The Quran text could not be loaded. Please check your connection and try again.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [surahId, saveProgress, translationLanguage]);

  useEffect(() => {
    void isChapterOffline(surahId).then(setOfflineAvailable);
  }, [surahId, verses]);

  const storeSetting = <T,>(key: string, value: T, setter: (value: T) => void) => {
    setter(value);
    writeStorage(key, value);
  };
  const verseTranslation = (verse: Verse) =>
    verse.translations?.[0] ? cleanTranslation(verse.translations[0].text) : "";
  const selectedText = selectedVerse
    ? `${selectedVerse.text_uthmani}\n${verseTranslation(selectedVerse)}\n${chapter?.name_simple} ${selectedVerse.verse_key}`
    : "";
  const shareImage = () => {
    if (!selectedVerse || !chapter) return;
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 630;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle =
      readerTheme === "dark" ? "#14261f" : readerTheme === "sepia" ? "#f2ead8" : "#fbf8ef";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#087454";
    ctx.font = "46px Amiri, serif";
    ctx.textAlign = "center";
    ctx.direction = "rtl";
    ctx.fillText(selectedVerse.text_uthmani, 600, 275, 1050);
    ctx.fillStyle = "#303b35";
    ctx.font = "26px sans-serif";
    ctx.direction = "ltr";
    const translation = verseTranslation(selectedVerse);
    if (translation) ctx.fillText(translation.slice(0, 180), 600, 370, 1000);
    ctx.fillText(`${chapter.name_simple} ${selectedVerse.verse_key} · Noor`, 600, 530);
    const link = document.createElement("a");
    link.download = `noor-${selectedVerse.verse_key.replace(":", "-")}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  if (loading)
    return (
      <div className="page">
        <div className="loading-panel">
          <div className="spinner" />
          <p>جار تحميل نص القرآن الموثّق…</p>
        </div>
      </div>
    );
  if (error || !chapter)
    return (
      <div className="page">
        <div className="error-panel">
          <p>{error || "بيانات السورة غير متاحة."}</p>
          <Link className="button button--outline" to="/quran">
            العودة إلى السور
          </Link>
        </div>
      </div>
    );

  return (
    <div className="page reader-page">
      <div className="reader-topline">
        <Link to="/quran" className="back-link">
          <ArrowLeft size={16} /> كل السور
        </Link>
        <Link to={`/recitations?surah=${surahId}`} className="reader-listen-link">
          <Headphones size={16} /> {language === "ar" ? "استمع إلى السورة" : "Listen to this surah"}
        </Link>
        <span className="eyebrow">قارئ القرآن</span>
      </div>
      <section className={`reader-title-card reader-theme-${readerTheme}`}>
        <div>
          <span className="eyebrow">
            سورة {String(chapter.id).padStart(3, "0")} ·{" "}
            {chapter.revelation_place === "makkah" ? "مكية" : "مدنية"}
          </span>
          <h1>{chapter.name_arabic}</h1>
          <p>
            {chapter.verses_count} آية <span>·</span> صفحات المصحف
          </p>
        </div>
        <div className="reader-title-arabic" lang="ar" dir="rtl">
          <BookOpen size={31} strokeWidth={1.3} />
        </div>
      </section>
      <div className="reader-tools">
        <span className="reader-source-label">
          النص القرآني بالرسم العثماني{" "}
          {offlineAvailable && <span className="offline-badge">متاحة دون اتصال</span>}
        </span>
        <div className="font-tools">
          <span>حجم النص</span>
          <button
            onClick={() => setFontSize(Math.max(22, fontSize - 2))}
            aria-label="تصغير الخط العربي"
          >
            <Minus size={15} />
          </button>
          <button
            onClick={() => setFontSize(Math.min(42, fontSize + 2))}
            aria-label="تكبير الخط العربي"
          >
            <Plus size={15} />
          </button>
        </div>
        <label className="reader-setting">
          ارتفاع السطر
          <input
            type="range"
            min="1.5"
            max="3"
            step="0.1"
            value={lineHeight}
            onChange={(event) =>
              storeSetting("noor.lineHeight", Number(event.target.value), setLineHeight)
            }
          />
        </label>
        <label className="reader-setting">
          <input
            type="checkbox"
            checked={showTranslation}
            onChange={(event) =>
              storeSetting("noor.showTranslation", event.target.checked, setShowTranslation)
            }
          />{" "}
          إظهار الترجمة
        </label>
        <label className="reader-setting">
          الترجمة
          <select
            value={translationLanguage}
            onChange={(event) =>
              storeSetting(
                "noor.translationLanguage",
                event.target.value as "en" | "fr",
                setTranslationLanguage,
              )
            }
          >
            <option value="en">English</option>
            <option value="fr">Français</option>
          </select>
        </label>
        <label className="reader-setting">
          المظهر
          <select
            value={readerTheme}
            onChange={(event) =>
              storeSetting(
                "noor.readerTheme",
                event.target.value as typeof readerTheme,
                setReaderTheme,
              )
            }
          >
            <option value="light">فاتح</option>
            <option value="sepia">هادئ</option>
            <option value="dark">داكن</option>
          </select>
        </label>
      </div>
      <PageFlip
        key={surahId}
        initialPage={initialPage}
        onPageChange={(pageIndex) => {
          const currentPage = mushafPages[Math.min(pageIndex, mushafPages.length - 1)];
          if (currentPage?.[1][0]) {
            const firstVerse = currentPage[1][0].verse_number;
            saveProgress(surahId, firstVerse);
            if (user && firstVerse > requestedVerse) {
              void recordNoorActivity("quran_reading", `surah:${surahId}`, {
                surahId,
              }).then(({ error: activityError }) => {
                if (activityError)
                  console.error("Could not record Quran reading activity.", activityError.code);
              });
            }
            const markWirdProgress = (item: string) => {
              const state = readWird();
              const previousCount = countWirdProgress(state);
              const updated = addWirdItem(state, item);
              if (user && previousCount < state.goal && countWirdProgress(updated) >= state.goal) {
                void recordNoorActivity("quran_goal", "daily-goal-completed", {
                  unit: state.unit,
                }).then(({ error: activityError }) => {
                  if (activityError)
                    console.error("Could not record Quran goal activity.", activityError.code);
                });
              }
            };
            const state = readWird();
            if (state.unit === "pages") {
              markWirdProgress(`page:${surahId}:${currentPage[0]}`);
            } else {
              currentPage[1].forEach((verse) => markWirdProgress(`verse:${verse.verse_key}`));
            }
          }
        }}
        pages={mushafPages.map(([pageNumber, pageVerses], pageIndex) => (
          <article
            className={`mushaf-paper-content reader-theme-${readerTheme}`}
            key={`${surahId}-${pageNumber}`}
          >
            <header className="mushaf-page-heading">
              <span>سورة {chapter.name_arabic}</span>
              <span>{chapter.revelation_place === "makkah" ? "مكية" : "مدنية"}</span>
            </header>
            {pageIndex === 0 && (
              <div className="mushaf-surah-title">
                <span>سُورَةُ</span>
                <strong lang="ar">{chapter.name_arabic}</strong>
                <i>{chapter.verses_count} آية</i>
              </div>
            )}
            <div className="mushaf-text" lang="ar" dir="rtl" style={{ fontSize, lineHeight }}>
              {pageVerses.map((verse) => {
                const saved = bookmarks.some((item) => item.key === verse.verse_key);
                return (
                  <span className="mushaf-verse" key={verse.id}>
                    <span
                      role="button"
                      tabIndex={0}
                      aria-label={`اختيار الآية ${verse.verse_key}`}
                      onClick={() => setSelectedVerse(verse)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          setSelectedVerse(verse);
                        }
                      }}
                    >
                      {verse.text_uthmani}
                    </span>
                    {showTranslation && verseTranslation(verse) && (
                      <span
                        className="verse-translation"
                        lang={translationLanguage}
                        dir={translationLanguage === "en" ? "ltr" : "ltr"}
                      >
                        {verseTranslation(verse)}
                      </span>
                    )}
                    <button
                      className={`mushaf-ayah-number ${saved ? "saved" : ""}`}
                      onClick={(event) => {
                        event.stopPropagation();
                        saveProgress(surahId, verse.verse_number);
                        toggleBookmark({
                          key: verse.verse_key,
                          arabic: verse.text_uthmani,
                          translation: "",
                          surahName: chapter.name_arabic,
                        });
                      }}
                      aria-label={
                        saved
                          ? `إزالة حفظ الآية ${verse.verse_number}`
                          : `حفظ الآية ${verse.verse_number}`
                      }
                      title={saved ? "إزالة الحفظ" : "حفظ الآية"}
                    >
                      {verse.verse_number.toLocaleString("ar")}
                    </button>
                  </span>
                );
              })}
            </div>
            <footer className="mushaf-page-footer">
              <span>نور</span>
              <span>{pageNumber.toLocaleString("ar")}</span>
              <span>
                {pageVerses[0]?.verse_number.toLocaleString("ar")}–
                {pageVerses[pageVerses.length - 1]?.verse_number.toLocaleString("ar")}
              </span>
            </footer>
          </article>
        ))}
      />
      {selectedVerse && (
        <section className="verse-actions" aria-label="إجراءات الآية">
          <p>
            {chapter.name_arabic} · {selectedVerse.verse_key}
          </p>
          <button type="button" onClick={() => void navigator.clipboard?.writeText(selectedText)}>
            نسخ الآية
          </button>
          <button
            type="button"
            onClick={() => {
              if (navigator.share)
                void navigator.share({
                  title: `Noor · ${selectedVerse.verse_key}`,
                  text: selectedText,
                });
              else void navigator.clipboard?.writeText(selectedText);
            }}
          >
            مشاركة
          </button>
          <button type="button" onClick={shareImage}>
            مشاركة كصورة
          </button>
          <input
            aria-label="اسم مجموعة الحفظ"
            placeholder="مجموعة (اختياري)"
            value={bookmarkCollection}
            onChange={(event) => setBookmarkCollection(event.target.value)}
          />
          <input
            aria-label="ملاحظة للحفظ"
            placeholder="ملاحظة (اختيارية)"
            value={bookmarkNote}
            onChange={(event) => setBookmarkNote(event.target.value)}
          />
          <button
            type="button"
            onClick={() => {
              toggleBookmark({
                key: selectedVerse.verse_key,
                arabic: selectedVerse.text_uthmani,
                translation: verseTranslation(selectedVerse),
                surahName: chapter.name_arabic,
                collection: bookmarkCollection.trim() || "مفضلاتي",
                note: bookmarkNote.trim(),
              });
              setSelectedVerse(null);
            }}
          >
            حفظ في مجموعة
          </button>
          <button type="button" onClick={() => setSelectedVerse(null)} aria-label="إغلاق">
            ×
          </button>
        </section>
      )}
      <div className="reader-pagination">
        {surahId > 1 ? (
          <button
            className="button button--outline"
            onClick={() => navigate(`/quran/${surahId - 1}`)}
          >
            <ArrowLeft size={16} /> السورة السابقة
          </button>
        ) : (
          <span />
        )}
        <button
          className="button button--green"
          onClick={() => navigate(`/quran/${Math.min(114, surahId + 1)}`)}
          disabled={surahId === 114}
        >
          السورة التالية <ArrowRight size={16} />
        </button>
      </div>
      <p className="source-note">
        النص القرآني بالرسم العثماني ومعلومات الصفحات من مصدر Quran.com.
      </p>
    </div>
  );
}
