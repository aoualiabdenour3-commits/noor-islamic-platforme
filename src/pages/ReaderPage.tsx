import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, BookOpen, Minus, Plus } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import PageFlip from "../components/PageFlip";
import { useApp } from "../contexts/AppContext";
import { fetchChapterVerses } from "../services/quran";
import type { Verse } from "../types";

export default function ReaderPage() {
  const { id } = useParams();
  const surahId = Number(id);
  const navigate = useNavigate();
  const { chapters, bookmarks, toggleBookmark, progress, saveProgress, fontSize, setFontSize } = useApp();
  const [verses, setVerses] = useState<Verse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const chapter = chapters.find((item) => item.id === surahId);
  const mushafPages = useMemo(() => {
    const groups = new Map<number, Verse[]>();
    for (const verse of verses) {
      const pageNumber = verse.page_number ?? Math.floor((verse.verse_number - 1) / 8) + 1;
      groups.set(pageNumber, [...(groups.get(pageNumber) ?? []), verse]);
    }
    return [...groups.entries()].sort(([a], [b]) => a - b);
  }, [verses]);
  const initialPage = Math.max(0, mushafPages.findIndex(([, pageVerses]) =>
    pageVerses.some((verse) => verse.verse_number >= progress.verse),
  ));

  useEffect(() => {
    if (!Number.isInteger(surahId) || surahId < 1 || surahId > 114) {
      setLoading(false);
      setError("That Surah number is not valid.");
      return;
    }
    let active = true;
    setLoading(true);
    setError("");
    fetchChapterVerses(surahId)
      .then((data) => {
        if (!active) return;
        setVerses(data);
        const savedVerse = progress.surahId === surahId ? progress.verse : 1;
        saveProgress(surahId, savedVerse);
      })
      .catch(() => {
        if (active) setError("The Quran text could not be loaded. Please check your connection and try again.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [surahId, saveProgress]);

  if (loading) return <div className="page"><div className="loading-panel"><div className="spinner" /><p>جار تحميل نص القرآن الموثّق…</p></div></div>;
  if (error || !chapter) return <div className="page"><div className="error-panel"><p>{error || "بيانات السورة غير متاحة."}</p><Link className="button button--outline" to="/quran">العودة إلى السور</Link></div></div>;

  return (
    <div className="page reader-page">
      <div className="reader-topline"><Link to="/quran" className="back-link"><ArrowLeft size={16} /> كل السور</Link><span className="eyebrow">قارئ القرآن</span></div>
      <section className="reader-title-card">
        <div><span className="eyebrow">سورة {String(chapter.id).padStart(3, "0")} · {chapter.revelation_place === "makkah" ? "مكية" : "مدنية"}</span><h1>{chapter.name_arabic}</h1><p>{chapter.verses_count} آية <span>·</span> صفحات المصحف</p></div>
        <div className="reader-title-arabic" lang="ar" dir="rtl"><BookOpen size={31} strokeWidth={1.3} /></div>
      </section>
      <div className="reader-tools">
        <span className="reader-source-label">النص القرآني بالرسم العثماني</span>
        <div className="font-tools"><span>حجم النص</span><button onClick={() => setFontSize(Math.max(22, fontSize - 2))} aria-label="تصغير الخط العربي"><Minus size={15} /></button><button onClick={() => setFontSize(Math.min(42, fontSize + 2))} aria-label="تكبير الخط العربي"><Plus size={15} /></button></div>
      </div>
      <PageFlip
        key={surahId}
        initialPage={initialPage}
        onPageChange={(pageIndex) => {
          const currentPage = mushafPages[Math.min(pageIndex, mushafPages.length - 1)];
          if (currentPage?.[1][0]) saveProgress(surahId, currentPage[1][0].verse_number);
        }}
        pages={mushafPages.map(([pageNumber, pageVerses], pageIndex) => (
          <article className="mushaf-paper-content" key={`${surahId}-${pageNumber}`}>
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
            <div className="mushaf-text" lang="ar" dir="rtl" style={{ fontSize }}>
              {pageVerses.map((verse) => {
                const saved = bookmarks.some((item) => item.key === verse.verse_key);
                return (
                  <span className="mushaf-verse" key={verse.id}>
                    {verse.text_uthmani}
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
                      aria-label={saved ? `إزالة حفظ الآية ${verse.verse_number}` : `حفظ الآية ${verse.verse_number}`}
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
              <span>{pageVerses[0]?.verse_number.toLocaleString("ar")}–{pageVerses[pageVerses.length - 1]?.verse_number.toLocaleString("ar")}</span>
            </footer>
          </article>
        ))}
      />
      <div className="reader-pagination">
        {surahId > 1 ? <button className="button button--outline" onClick={() => navigate(`/quran/${surahId - 1}`)}><ArrowLeft size={16} /> السورة السابقة</button> : <span />}
        <button className="button button--green" onClick={() => navigate(`/quran/${Math.min(114, surahId + 1)}`)} disabled={surahId === 114}>السورة التالية <ArrowRight size={16} /></button>
      </div>
      <p className="source-note">النص القرآني بالرسم العثماني ومعلومات الصفحات من مصدر Quran.com.</p>
    </div>
  );
}

