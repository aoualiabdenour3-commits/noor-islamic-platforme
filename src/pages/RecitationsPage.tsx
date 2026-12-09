import { useEffect, useMemo, useState } from "react";
import { Heart, Headphones, LoaderCircle, Play, Search } from "lucide-react";
import { useApp } from "../contexts/AppContext";
import { fetchReciters } from "../services/quran";
import type { Reciter } from "../types";
import { readStorage, writeStorage } from "../services/storage";

const requestedReciters = [
  "Mishary Rashid Alafasy",
  "Abdul Rahman Al-Sudais",
  "Maher Al-Muaiqly",
  "Abdul Basit Abdus Samad",
  "Saad Al-Ghamdi",
];

export default function RecitationsPage() {
  const { chapters, favorites, toggleFavorite, playChapter, playerLoading } = useApp();
  const [reciters, setReciters] = useState<Reciter[]>([]);
  const [selectedReciter, setSelectedReciter] = useState<number | null>(() =>
    readStorage<number | null>("noor.preferredReciter", null),
  );
  const [selectedSurah, setSelectedSurah] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");

  useEffect(() => {
    let active = true;
    fetchReciters()
      .then((data) => {
        if (!active) return;
        setReciters(data);
        const preferred = readStorage<number | null>("noor.preferredReciter", null);
        setSelectedReciter(
          preferred && data.some((reciter) => reciter.id === preferred)
            ? preferred
            : (data[0]?.id ?? null),
        );
      })
      .catch(() => {
        if (active) setError("The reciter library could not be loaded from Quran.com.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(
    () => reciters.filter((item) => item.name.toLowerCase().includes(query.toLowerCase())),
    [query, reciters],
  );
  const availableRequested = requestedReciters.filter((name) => {
    const normalized = name.toLowerCase().replace(/[^a-z]/g, "");
    return reciters.some((reciter) =>
      reciter.name
        .toLowerCase()
        .replace(/[^a-z]/g, "")
        .includes(normalized.slice(-8)),
    );
  });
  const unavailableRequested = requestedReciters.filter(
    (name) => !availableRequested.includes(name),
  );
  const chapter = chapters.find((item) => item.id === selectedSurah);

  return (
    <div className="page recitations-page">
      <section className="page-heading recitations-heading">
        <div>
          <span className="eyebrow">استمع وتأمل</span>
          <h1>التلاوات</h1>
          <p>اجعل لكلام القرآن مكانًا هادئًا في يومك.</p>
        </div>
        <div className="recitation-heading-icon">
          <Headphones size={27} strokeWidth={1.4} />
        </div>
      </section>
      <section className="recitation-feature">
        <div className="recitation-feature-art">
          <div className="sound-wave">
            <i />
            <i />
            <i />
            <i />
            <i />
            <i />
            <i />
            <i />
            <i />
          </div>
          <span>۞</span>
        </div>
        <div className="recitation-feature-copy">
          <span className="eyebrow">لحظة هدوء</span>
          <h2>استمع بحضور قلب.</h2>
          <p>
            اختر قارئًا وسورة. تُحمّل التسجيلات مباشرة من مصدر Quran.com ولا يتم تقديم أي تسجيل وهمي.
          </p>
        </div>
      </section>
      <section className="recitation-picker">
        <div className="section-card-heading">
          <div>
            <span className="eyebrow">المكتبة</span>
            <h2>اختر قارئًا</h2>
          </div>
          <span className="live-source-pill">مصدر مباشر</span>
        </div>
        <div className="recitation-controls">
          <label className="select-field">
            <span>السورة</span>
            <select
              value={selectedSurah}
              onChange={(event) => setSelectedSurah(Number(event.target.value))}
            >
              {chapters.map((item) => (
                <option key={item.id} value={item.id}>
                  {String(item.id).padStart(3, "0")} · {item.name_arabic}
                </option>
              ))}
            </select>
          </label>
          <label className="search-field reciter-search">
            <Search size={16} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="ابحث عن قارئ…"
            />
          </label>
        </div>
        {loading ? (
          <div className="loading-panel compact">
            <div className="spinner" />
            <p>جار البحث عن التسجيلات المتاحة…</p>
          </div>
        ) : error ? (
          <div className="error-panel compact">
            <p>تعذر تحميل مكتبة القراء.</p>
            <button className="button button--outline" onClick={() => window.location.reload()}>
              حاول مرة أخرى
            </button>
          </div>
        ) : (
          <div className="reciter-list">
            {filtered.map((reciter) => (
              <article
                className={`reciter-row ${selectedReciter === reciter.id ? "selected" : ""}`}
                key={`${reciter.id}-${reciter.name}`}
              >
                <button
                  className={`reciter-select ${selectedReciter === reciter.id ? "selected" : ""}`}
                  onClick={() => {
                    setSelectedReciter(reciter.id);
                    writeStorage("noor.preferredReciter", reciter.id);
                  }}
                  aria-label={`Select ${reciter.name}`}
                >
                  <span className="reciter-avatar">{reciter.name.charAt(0)}</span>
                  <span className="reciter-details">
                    <strong>{reciter.name}</strong>
                    <small>{reciter.style || "Quran recitation"}</small>
                  </span>
                </button>
                <button
                  className={`icon-btn favorite-btn ${favorites.includes(reciter.id) ? "saved" : ""}`}
                  onClick={() => toggleFavorite(reciter.id)}
                  aria-label={
                    favorites.includes(reciter.id) ? "Remove from favorites" : "Add to favorites"
                  }
                  title="Favorite reciter"
                >
                  <Heart
                    size={17}
                    fill={favorites.includes(reciter.id) ? "currentColor" : "none"}
                  />
                </button>
                <button
                  className="button button--green reciter-play"
                  disabled={playerLoading}
                  onClick={() => chapter && void playChapter(reciter.id, reciter.name, chapter.id)}
                >
                  {playerLoading && selectedReciter === reciter.id ? (
                    <LoaderCircle size={16} className="spin" />
                  ) : (
                    <Play size={15} fill="currentColor" />
                  )}
                  <span>تشغيل</span>
                </button>
              </article>
            ))}
            {filtered.length === 0 && (
              <div className="empty-panel">لا يوجد قارئ بهذا الاسم في المصدر الحالي.</div>
            )}
          </div>
        )}
        {unavailableRequested.length > 0 && (
          <p className="availability-note">
            <strong>Not listed by the current source:</strong> {unavailableRequested.join(", ")}.
            Noor won’t invent a recording link; these will appear if the provider makes them
            available.
          </p>
        )}
        <p className="source-note">
          Reciter list and recording URLs are supplied by Quran.com API. Third-party audio is
          streamed, not cached by Noor.
        </p>
      </section>
    </div>
  );
}
