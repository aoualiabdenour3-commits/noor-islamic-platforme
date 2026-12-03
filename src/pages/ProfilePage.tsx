import { useEffect, useMemo, useState } from "react";
import { ArrowRight, BookOpen, Check, ChevronRight, Moon, Sun, UserRound } from "lucide-react";
import { Link } from "react-router-dom";
import { prayers } from "../data/content";
import { getTodayPrayerMarks, useApp } from "../contexts/AppContext";
import { fetchReciters } from "../services/quran";
import type { Reciter } from "../types";

export default function ProfilePage() {
  const {
    displayName,
    setDisplayName,
    darkMode,
    bookmarks,
    chapters,
    progress,
    prayerMarks,
    favorites,
  } = useApp();
  const [reciters, setReciters] = useState<Reciter[]>([]);
  const progressChapter = chapters.find((chapter) => chapter.id === progress.surahId);
  const todayPrayers = getTodayPrayerMarks(prayerMarks);
  const favoriteNames = useMemo(() => reciters.filter((item) => favorites.includes(item.id)), [favorites, reciters]);

  useEffect(() => {
    fetchReciters().then(setReciters).catch(() => setReciters([]));
  }, []);

  return (
    <div className="page profile-page">
      <section className="page-heading"><div><span className="eyebrow">مساحتك الخاصة</span><h1>حسابك وإعداداتك</h1><p>ممارستك وعلى وتيرتك. تبقى بياناتك على هذا الجهاز.</p></div><div className="profile-heading-mark"><UserRound size={25} /></div></section>
      <section className="profile-card">
        <div className="profile-avatar">A<span>✦</span></div>
        <div className="profile-user"><span className="eyebrow">ملف نور</span><h2>{displayName || "صديق نور"}</h2><p>لا تحتاج إلى حساب؛ تحفظ تفضيلاتك على الجهاز.</p></div>
        <label className="name-field"><span>الاسم الظاهر</span><input value={displayName} maxLength={30} onChange={(event) => setDisplayName(event.target.value)} placeholder="اسمك" /></label>
      </section>
      <div className="profile-columns">
        <section className="preferences-card">
          <div className="section-card-heading"><div><span className="eyebrow">اجعلها مناسبة لك</span><h2>التفضيلات</h2></div></div>
          <div className="preference-row"><span className="preference-icon"><span lang="ar">ع</span></span><span className="preference-label"><strong>اللغة</strong><small>العربية · اتجاه من اليمين إلى اليسار</small></span><span className="demo-pill">عربي</span></div>
          <div className="preference-row"><span className="preference-icon">{darkMode ? <Moon size={16} /> : <Sun size={16} />}</span><span className="preference-label"><strong>المظهر</strong><small>{darkMode ? "الوضع الليلي" : "الوضع النهاري الهادئ"}</small></span><span className="demo-pill">اسحب مصباح نور في الأعلى</span></div>
          <div className="local-data-note"><Check size={15} /><span>تُحفظ الإشارات المرجعية وتقدم القراءة وصلاة اليوم على هذا المتصفح فقط.</span></div>
        </section>
        <section className="progress-card">
          <div className="section-card-heading"><div><span className="eyebrow">رحلتك</span><h2>ممارستك في نظرة</h2></div></div>
          <Link className="stat-row" to={`/quran/${progress.surahId}`}><span className="stat-icon"><BookOpen size={17} /></span><span><strong>تقدم القراءة</strong><small>{progressChapter?.name_arabic ?? "الفاتحة"} · الآية {progress.verse}</small></span><ChevronRight size={17} /></Link>
          <div className="stat-row"><span className="stat-icon stat-icon--gold"><Check size={17} /></span><span><strong>صلوات اليوم المكتملة</strong><small>{todayPrayers.length} من أصل {prayers.length} مكتملة</small></span><span className="stat-value">{todayPrayers.length}/{prayers.length}</span></div>
          <div className="stat-row"><span className="stat-icon stat-icon--rose"><span>♡</span></span><span><strong>الآيات المحفوظة</strong><small>{bookmarks.length} آيات محفوظة</small></span><span className="stat-value">{bookmarks.length}</span></div>
          <div className="stat-row"><span className="stat-icon"><span>♫</span></span><span><strong>القراء المفضلون</strong><small>{favoriteNames.map((item) => item.name).join("، ") || "احفظ صوتًا تحبه"}</small></span></div>
        </section>
      </div>
      <section className="bookmarks-section">
        <div className="section-card-heading"><div><span className="eyebrow">احفظها قريبًا</span><h2>الآيات المحفوظة</h2></div>{bookmarks.length > 0 && <span className="bookmark-count">{bookmarks.length} محفوظة</span>}</div>
        {bookmarks.length === 0 ? <div className="empty-panel bookmark-empty">ستظهر آياتك المحفوظة هنا. اضغط علامة الحفظ في قارئ القرآن للاحتفاظ بآية.</div> : <div className="bookmark-grid">{bookmarks.map((bookmark) => {
          const [surah] = bookmark.key.split(":");
          return <Link className="bookmark-card" key={bookmark.key} to={`/quran/${surah}`}><span className="bookmark-ref">{bookmark.surahName} · {bookmark.key}</span><p className="bookmark-arabic" lang="ar" dir="rtl">{bookmark.arabic}</p><p>نص قرآني موثّق</p><span className="bookmark-open">افتح السورة <ArrowRight size={14} /></span></Link>;
        })}</div>}
      </section>
      <p className="quiet-note">نور نسخة تجريبية؛ لا ينشئ حسابًا ولا يرسل تفضيلاتك إلى خادم.</p>
    </div>
  );
}
