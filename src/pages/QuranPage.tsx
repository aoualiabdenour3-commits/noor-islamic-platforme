import { useMemo, useState } from "react";
import { ArrowDownAZ, BookOpen, Search, X } from "lucide-react";
import { Link } from "react-router-dom";
import { useApp } from "../contexts/AppContext";

export default function QuranPage() {
  const { chapters, chaptersLoading, chaptersError } = useApp();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "makkah" | "madinah">("all");
  const matches = useMemo(() => chapters.filter((chapter) => {
    const text = `${chapter.name_simple} ${chapter.translated_name.name} ${chapter.name_arabic} ${chapter.id}`;
    return text.toLowerCase().includes(query.toLowerCase()) && (filter === "all" || chapter.revelation_place === filter);
  }), [chapters, filter, query]);

  return (
    <div className="page quran-page">
      <section className="page-heading quran-heading">
        <div><span className="eyebrow">القرآن الكريم</span><h1>لحظة مع القرآن</h1><p>تأمل كلام الله آيةً آية.</p></div>
        <div className="quran-heading-art"><BookOpen size={30} strokeWidth={1.2} /><span>ٱلْقُرْآنُ</span></div>
      </section>
      <div className="quran-toolbar">
        <label className="search-field"><Search size={18} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="ابحث عن سورة…" /><span className="search-shortcut">114</span>{query && <button onClick={() => setQuery("")} aria-label="مسح البحث"><X size={15} /></button>}</label>
        <div className="filter-pills" aria-label="Filter by revelation">
          {(["all", "makkah", "madinah"] as const).map((item) => <button key={item} className={filter === item ? "active" : ""} onClick={() => setFilter(item)}>{item === "all" ? "كل السور" : item === "makkah" ? "مكية" : "مدنية"}</button>)}
        </div>
      </div>
      {chaptersLoading ? <div className="loading-panel"><div className="spinner" /><p>جار تحميل السور…</p></div> : chaptersError ? <div className="error-panel"><BookOpen size={20} /><p>تعذر تحميل السور. تحقق من الاتصال وحاول مرة أخرى.</p><button className="button button--outline" onClick={() => window.location.reload()}>حاول مرة أخرى</button></div> : (
        <section className="surah-list" aria-label="Surah list">
          {matches.map((chapter) => (
            <Link to={`/quran/${chapter.id}`} key={chapter.id} className="surah-row">
              <span className="surah-number"><i>{chapter.id}</i></span>
              <span className="surah-title"><strong>{chapter.name_arabic}</strong><small>سورة {chapter.name_simple} <span>·</span> {chapter.verses_count} آية</small></span>
              <span className="surah-arabic" lang="ar" dir="rtl">{chapter.name_arabic}</span>
              <span className="surah-place"><ArrowDownAZ size={12} />{chapter.revelation_place === "makkah" ? "مكية" : "مدنية"}</span>
            </Link>
          ))}
          {matches.length === 0 && <div className="empty-panel">لا توجد سورة تطابق بحثك.</div>}
        </section>
      )}
      <p className="source-note quran-source">Surah names and counts provided by Quran.com API. English translation: Saheeh International.</p>
    </div>
  );
}
