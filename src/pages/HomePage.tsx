import { useEffect, useMemo, useState } from "react";
import { ArrowDownRight, ArrowRight, BookOpen, Check, ChevronRight, Clock3, Headphones, Heart, MoonStar, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { duas, prayers, stories } from "../data/content";
import { getTodayPrayerMarks, useApp } from "../contexts/AppContext";
import { getSavedPrayerLocation } from "../services/prayer";
import { fetchChapterVerses } from "../services/quran";
import type { Verse } from "../types";

export default function HomePage() {
  const { displayName, progress, chapters, prayerMarks } = useApp();
  const prayerLocation = getSavedPrayerLocation();
  const [dailyVerse, setDailyVerse] = useState<Verse | null>(null);
  const [verseError, setVerseError] = useState(false);
  const story = stories[2];
  const todayDua = duas[0];
  const date = useMemo(
    () => new Intl.DateTimeFormat("ar", { weekday: "long", month: "long", day: "numeric" }).format(new Date()),
    [],
  );
  const continueSurah = chapters.find((chapter) => chapter.id === progress.surahId);
  const completedPrayers = getTodayPrayerMarks(prayerMarks).length;

  useEffect(() => {
    let active = true;
    fetchChapterVerses(94)
      .then((verses) => {
        if (active) setDailyVerse(verses.find((verse) => verse.verse_number === 5) ?? null);
      })
      .catch(() => {
        if (active) setVerseError(true);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="page home-page">
      <section className="welcome-strip">
        <div>
          <span className="eyebrow">{date} <span className="dot-separator">·</span> مساحة من السكينة</span>
          <h1>السلام عليكم، {displayName}</h1>
          <p>خطوة صغيرة، بنية صادقة، ويوم أقرب إلى النور.</p>
        </div>
        <div className="welcome-mark" aria-hidden="true"><span>ن</span><i>✦</i></div>
      </section>

      <section className="hero-card">
        <div className="hero-pattern" aria-hidden="true" />
        <div className="hero-copy">
          <span className="hero-kicker"><Sparkles size={14} /> آية اليوم</span>
          {dailyVerse ? (
            <>
              <p className="hero-arabic" lang="ar" dir="rtl">{dailyVerse.text_uthmani}</p>
              <p className="hero-translation">آية تَصحَبك بهدوء طوال يومك.</p>
              <span className="hero-reference">سورة الشرح · 94:{dailyVerse.verse_number}</span>
            </>
          ) : verseError ? (
            <p className="hero-translation">تعذّر تحميل الآية المباشرة. يرجى التحقق من الاتصال.</p>
          ) : <div className="skeleton-line" />}
          <Link className="hero-link" to="/quran/94">اقرأ القرآن <ArrowRight size={15} /></Link>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="art-sun" />
          <div className="art-dome"><span /></div>
          <div className="art-minaret art-minaret--one" />
          <div className="art-minaret art-minaret--two" />
          <div className="art-hill" />
          <span className="art-star art-star--one">✧</span>
          <span className="art-star art-star--two">✦</span>
        </div>
      </section>

      <div className="home-section-heading">
        <div><span className="eyebrow">عادتك اليومية</span><h2>خطوة صغيرة كل يوم</h2></div>
        <Link className="text-link" to="/prayer">شاهد يومك <ArrowRight size={15} /></Link>
      </div>
      <section className="dashboard-grid">
        <Link to={`/quran/${progress.surahId}`} className="feature-card continue-card">
          <div className="card-icon card-icon--green"><BookOpen size={19} /></div>
          <span className="eyebrow">تابع من حيث توقفت</span>
          <h3>{continueSurah?.name_arabic ?? "تابع القراءة"}</h3>
          <p>الآية {progress.verse}</p>
          <div className="reading-progress"><span style={{ width: `${Math.min(100, Math.round((progress.verse / (continueSurah?.verses_count ?? 1)) * 100))}%` }} /></div>
          <span className="card-action">تابع القراءة <ArrowRight size={15} /></span>
        </Link>
        <Link to="/prayer" className="feature-card prayer-preview">
          <div className="card-topline"><div className="card-icon card-icon--gold"><MoonStar size={19} /></div><span className="demo-pill">مواقيت حسب الموقع</span></div>
          <span className="eyebrow">صلواتك</span>
          <h3>{completedPrayers} من 5 اليوم</h3>
          <div className="prayer-mini-row">{prayers.map((name) => <span key={name}>{{ Fajr: "ف", Dhuhr: "ظ", Asr: "ع", Maghrib: "م", Isha: "ع" }[name]}</span>)}</div>
          <p>AlAdhan · {prayerLocation.name}</p>
        </Link>
        <Link to="/recitations" className="feature-card recitation-card">
          <div className="card-icon card-icon--cream"><Headphones size={19} /></div>
          <span className="eyebrow">استمع وتأمّل</span>
          <h3>صوت لكل لحظة</h3>
          <p>استكشف تلاوات القراء المشهورين.</p>
          <span className="card-action">تصفح التلاوات <ArrowRight size={15} /></span>
        </Link>
        <Link to="/learn" className="feature-card learn-preview">
          <div className="card-topline"><div className="card-icon card-icon--peach"><Heart size={19} /></div><span className="read-time"><Clock3 size={13} /> {story.minutes} دقائق</span></div>
          <span className="eyebrow">قصة للتأمل</span>
          <h3>{story.title}</h3>
          <p>{story.label}</p>
          <span className="card-action">اقرأ القصة <ArrowRight size={15} /></span>
        </Link>
      </section>

      <section className="home-bottom-grid">
        <article className="dua-card">
          <div className="section-card-heading"><div><span className="eyebrow">كلمات تحفظها</span><h2>{todayDua.title}</h2></div><Link to="/learn?tab=duas" className="round-arrow" aria-label="جميع الأدعية"><ArrowDownRight size={17} /></Link></div>
          <p className="dua-arabic" lang="ar" dir="rtl">{todayDua.arabic}</p>
          <p className="dua-meaning">{todayDua.meaning}</p>
          <span className="source-note">{todayDua.source}</span>
        </article>
        <article className="quick-links-card">
          <span className="eyebrow">لحظة لك</span>
          <h2>اختر من أين تبدأ</h2>
          <Link to="/quran" className="quick-link"><span className="quick-icon"><BookOpen size={17} /></span><span><strong>افتح القرآن</strong><small>استكشف السور الـ114</small></span><ChevronRight size={17} /></Link>
          <Link to="/prayer" className="quick-link"><span className="quick-icon quick-icon--sand"><Check size={17} /></span><span><strong>علّم صلاة</strong><small>حافظ على إيقاع هادئ</small></span><ChevronRight size={17} /></Link>
          <Link to="/learn" className="quick-link"><span className="quick-icon quick-icon--rose"><Heart size={17} /></span><span><strong>تعلّم شيئًا جديدًا</strong><small>قصص وأدعية وأساسيات</small></span><ChevronRight size={17} /></Link>
        </article>
      </section>
      <p className="quiet-note">تذكير لطيف: كل خطوة نحو الخير لها أثر.</p>
    </div>
  );
}
