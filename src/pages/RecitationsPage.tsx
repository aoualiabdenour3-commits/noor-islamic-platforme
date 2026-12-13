import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Heart, Headphones, LoaderCircle, Play, Search } from "lucide-react";
import { useApp } from "../contexts/AppContext";
import { useLanguage } from "../i18n/LanguageContext";
import { fetchQuranAudioCatalog, recordingsForSurah } from "../services/quranAudio";
import { readStorage, writeStorage } from "../services/storage";
import type { QuranAudioRecording, QuranAudioSelection } from "../types";

type LibraryFilter = "all" | "favorites" | "murattal" | "mujawwad" | "latest";
type FavoriteRecording = { recitationCode: string; surahId: number };

const curatedReciterOrder = [
  "abdulbasit-abdulsamad",
  "mishary-alafasy",
  "maher-muaiqly",
  "abdulrahman-sudais",
  "yasser-dosari",
  "mahmoud-husary",
  "muhammad-minshawi",
  "saad-ghamdi",
  "fares-abbad",
  "hani-rifai",
  "abubakr-shatri",
  "idrees-abkar",
  "ali-hudhaifi",
  "mustafa-ismail",
  "muhammad-ayyub",
];
const curatedReciters = new Set(curatedReciterOrder);
const curatedRank = new Map(curatedReciterOrder.map((code, index) => [code, index]));

const styleLabels: Record<string, { ar: string; en: string }> = {
  murattal: { ar: "مرتّل", en: "Murattal" },
  mujawwad: { ar: "مجوّد", en: "Mujawwad" },
  muallim: { ar: "معلّم", en: "Muallim" },
  archival: { ar: "تسجيل أرشيفي", en: "Archival" },
  featured: { ar: "مختارة", en: "Featured" },
};

function recordingStyle(style: string | null, language: "ar" | "en") {
  if (!style) return language === "ar" ? "نوع الأداء غير محدد" : "Style not specified";
  return styleLabels[style]?.[language] ?? style;
}

function recordingKey(recitationCode: string, surahId: number) {
  return `${recitationCode}:${surahId}`;
}

function makeSelection(recording: QuranAudioRecording): QuranAudioSelection {
  return {
    reciterCode: recording.reciter.code,
    reciterName: recording.reciter.name,
    recitationCode: recording.code,
    riwayahName: recording.riwayahs
      .map((item) => item.name)
      .filter(Boolean)
      .join("، "),
    style: recording.style,
    availableSurahs: recording.coverage.surahs,
    creditUrl: "https://www.mp3quran.net/eng",
  };
}

export default function RecitationsPage() {
  const { chapters, language, playRecitation, playerLoading, track } = useApp();
  const { language: interfaceLanguage } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedSurah = Number(searchParams.get("surah"));
  const [selectedSurah, setSelectedSurah] = useState(
    Number.isInteger(requestedSurah) && requestedSurah >= 1 && requestedSurah <= 114
      ? requestedSurah
      : 1,
  );
  const [catalog, setCatalog] = useState<QuranAudioRecording[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [surahSearch, setSurahSearch] = useState("");
  const [riwayahFilter, setRiwayahFilter] = useState("all");
  const [styleFilter, setStyleFilter] = useState("all");
  const [filter, setFilter] = useState<LibraryFilter>("all");
  const [favorites, setFavorites] = useState<FavoriteRecording[]>(() =>
    readStorage<FavoriteRecording[]>("noor.favoriteRecitations", []),
  );
  const isArabic = interfaceLanguage === "ar";
  const text = useCallback((ar: string, en: string) => (isArabic ? ar : en), [isArabic]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    fetchQuranAudioCatalog(language)
      .then((data) => {
        if (active) setCatalog(data);
      })
      .catch((reason: unknown) => {
        if (!active) return;
        const status = reason instanceof Error && "status" in reason ? reason.status : undefined;
        setError(
          status === 429
            ? text(
                "وصل مصدر التلاوات إلى حد الطلبات المؤقت. انتظر قليلاً ثم أعد المحاولة.",
                "The audio provider is temporarily rate limited. Please wait briefly and retry.",
              )
            : text(
                "تعذر تحميل مكتبة التلاوات. تحقق من اتصالك ثم أعد المحاولة.",
                "The recitation library could not load. Check your connection and try again.",
              ),
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [language, text]);

  useEffect(() => {
    const fromUrl = Number(searchParams.get("surah"));
    if (Number.isInteger(fromUrl) && fromUrl >= 1 && fromUrl <= 114 && fromUrl !== selectedSurah) {
      setSelectedSurah(fromUrl);
    }
  }, [searchParams, selectedSurah]);

  const chapter = chapters.find((item) => item.id === selectedSurah);
  const available = useMemo(
    () =>
      recordingsForSurah(catalog, selectedSurah)
        .filter((recording) => curatedReciters.has(recording.reciter.code))
        .sort(
          (a, b) =>
            (curatedRank.get(a.reciter.code) ?? Number.MAX_SAFE_INTEGER) -
              (curatedRank.get(b.reciter.code) ?? Number.MAX_SAFE_INTEGER) ||
            a.reciter.name.localeCompare(b.reciter.name),
        ),
    [catalog, selectedSurah],
  );
  const riwayahs = useMemo(() => {
    const items = new Map<string, string>();
    available.forEach((recording) =>
      recording.riwayahs.forEach((riwayah) => {
        if (riwayah.code) items.set(riwayah.code, riwayah.name || riwayah.code);
      }),
    );
    return [...items.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [available]);
  const styles = useMemo(
    () => [...new Set(available.map((recording) => recording.style).filter(Boolean))].sort(),
    [available],
  );
  const filtered = useMemo(() => {
    const needle = search.trim().toLocaleLowerCase();
    const latestCutoff = Date.now() - 90 * 24 * 60 * 60 * 1000;
    return available.filter((recording) => {
      const favorite = favorites.some(
        (item) => item.recitationCode === recording.code && item.surahId === selectedSurah,
      );
      if (filter === "favorites" && !favorite) return false;
      if (filter === "murattal" && recording.style !== "murattal") return false;
      if (filter === "mujawwad" && recording.style !== "mujawwad") return false;
      if (filter === "latest" && Date.parse(recording.updated_at) < latestCutoff) return false;
      if (
        riwayahFilter !== "all" &&
        !recording.riwayahs.some((item) => item.code === riwayahFilter)
      ) {
        return false;
      }
      if (styleFilter !== "all" && recording.style !== styleFilter) return false;
      if (needle) {
        const haystack = [
          recording.reciter.name,
          recording.reciter.name_latin,
          recording.code,
          recording.style,
          ...recording.riwayahs.map((item) => item.name),
          ...recording.riwayahs.map((item) => item.code),
        ]
          .filter(Boolean)
          .join(" ")
          .toLocaleLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      return true;
    });
  }, [available, favorites, filter, riwayahFilter, search, selectedSurah, styleFilter]);

  function chooseSurah(surahId: number) {
    setSelectedSurah(surahId);
    const next = new URLSearchParams(searchParams);
    next.set("surah", String(surahId));
    setSearchParams(next, { replace: true });
  }

  function toggleFavorite(recording: QuranAudioRecording) {
    const key = recordingKey(recording.code, selectedSurah);
    const next = favorites.some((item) => recordingKey(item.recitationCode, item.surahId) === key)
      ? favorites.filter((item) => recordingKey(item.recitationCode, item.surahId) !== key)
      : [...favorites, { recitationCode: recording.code, surahId: selectedSurah }];
    setFavorites(next);
    writeStorage("noor.favoriteRecitations", next);
  }

  const filters: Array<{ id: LibraryFilter; label: string }> = [
    { id: "all", label: text("أفضل 15 قارئاً", "Selected 15 reciters") },
    { id: "favorites", label: text("المفضلة", "Favorites") },
    { id: "murattal", label: text("مرتّل", "Murattal") },
    { id: "mujawwad", label: text("مجوّد", "Mujawwad") },
    { id: "latest", label: text("الأحدث", "Recently updated") },
  ];

  return (
    <div className="page recitations-page" lang={interfaceLanguage} dir={isArabic ? "rtl" : "ltr"}>
      <section className="page-heading recitations-heading">
        <div>
          <span className="eyebrow">{text("مكتبة صوتية متجددة", "A growing audio library")}</span>
          <h1>{text("تلاوات القرآن الكريم", "Quran recitations")}</h1>
          <p>
            {text(
              "اختر السورة، ثم تصفح القراء والروايات المتاحة لها من المصدر مباشرة.",
              "Choose a surah, then browse the reciters and readings actually available for it.",
            )}
          </p>
        </div>
        <div className="recitation-heading-icon">
          <Headphones size={27} strokeWidth={1.4} />
        </div>
      </section>

      <section className="recitation-feature">
        <div className="recitation-feature-art" aria-hidden="true">
          <span>۞</span>
        </div>
        <div className="recitation-feature-copy">
          <span className="eyebrow">{text("بصوت يرافق يومك", "Listen at your own pace")}</span>
          <h2>{text("استمع بحضور قلب.", "Listen with presence.")}</h2>
          <p>
            {text(
              "تُعرض التسجيلات المتاحة فعلياً لكل سورة، ولا يُحمّل الصوت إلا عند الضغط على تشغيل.",
              "Only recordings available for the selected surah are shown. Audio streams when you press play.",
            )}
          </p>
        </div>
      </section>

      <section className="recitation-picker audio-library" aria-labelledby="audio-library-title">
        <div className="section-card-heading">
          <div>
            <span className="eyebrow">
              {text("من مكتبة MP3Quran", "From the MP3Quran catalog")}
            </span>
            <h2 id="audio-library-title">
              {chapter
                ? text(
                    `التسجيلات المتاحة · ${chapter.name_arabic}`,
                    `Available recordings · ${chapter.translated_name.name}`,
                  )
                : text("اختر سورة", "Choose a surah")}
            </h2>
          </div>
          {!loading && !error && (
            <span className="live-source-pill">
              {text(
                `${new Set(available.map((item) => item.reciter.code)).size} قارئ · ${available.length} تسجيلاً`,
                `${new Set(available.map((item) => item.reciter.code)).size} reciters · ${available.length} recordings`,
              )}
            </span>
          )}
        </div>

        <div className="audio-library-controls">
          <label className="select-field">
            <span>{text("السورة", "Surah")}</span>
            <select
              value={selectedSurah}
              onChange={(event) => chooseSurah(Number(event.target.value))}
            >
              {chapters.map((item) => (
                <option key={item.id} value={item.id}>
                  {String(item.id).padStart(3, "0")} ·{" "}
                  {isArabic ? item.name_arabic : item.translated_name.name}
                </option>
              ))}
            </select>
          </label>
          <label className="search-field audio-surah-search">
            <Search size={16} />
            <input
              value={surahSearch}
              onChange={(event) => {
                const value = event.target.value;
                setSurahSearch(value);
                const normalized = value.trim().toLocaleLowerCase();
                const match = chapters.find((item) =>
                  [item.name_arabic, item.name_simple, item.translated_name.name].some(
                    (name) => name.toLocaleLowerCase() === normalized,
                  ),
                );
                if (match) chooseSurah(match.id);
              }}
              list="noor-audio-surahs"
              placeholder={text("ابحث باسم السورة…", "Find a surah by name…")}
            />
            <datalist id="noor-audio-surahs">
              {chapters.map((item) => (
                <option
                  key={item.id}
                  value={isArabic ? item.name_arabic : item.translated_name.name}
                />
              ))}
            </datalist>
          </label>
          <label className="search-field audio-reciter-search">
            <Search size={16} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={text("القارئ أو الرواية أو الأداء…", "Reciter, riwayah, or style…")}
            />
          </label>
          <label className="select-field audio-riwayah-select">
            <span>{text("الرواية", "Riwayah")}</span>
            <select
              value={riwayahFilter}
              onChange={(event) => setRiwayahFilter(event.target.value)}
            >
              <option value="all">{text("كل الروايات المتاحة", "All available")}</option>
              {riwayahs.map(([code, name]) => (
                <option key={code} value={code}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label className="select-field audio-style-select">
            <span>{text("الأداء", "Style")}</span>
            <select value={styleFilter} onChange={(event) => setStyleFilter(event.target.value)}>
              <option value="all">{text("كل الأنواع", "All styles")}</option>
              {styles.map((style) => (
                <option key={style} value={style as string}>
                  {recordingStyle(style as string, interfaceLanguage)}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div
          className="audio-filter-tabs"
          role="group"
          aria-label={text("تصفية التسجيلات", "Filter recordings")}
        >
          {filters.map((item) => (
            <button
              key={item.id}
              type="button"
              className={filter === item.id ? "active" : ""}
              aria-pressed={filter === item.id}
              onClick={() => setFilter(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="loading-panel compact" role="status">
            <div className="spinner" />
            <p>{text("جار تحميل بيانات القرّاء والتسجيلات…", "Loading reciters and recordings…")}</p>
          </div>
        ) : error ? (
          <div className="error-panel compact" role="alert">
            <p>{error}</p>
            <button className="button button--outline" onClick={() => window.location.reload()}>
              {text("إعادة المحاولة", "Try again")}
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="empty-panel">
            {text(
              "لا توجد تسجيلات تطابق عوامل التصفية لهذه السورة. جرّب اختيار رواية أو أداء آخر.",
              "No recordings match these filters for this surah. Try another riwayah or style.",
            )}
          </div>
        ) : (
          <div className="audio-recording-list">
            {filtered.map((recording) => {
              const favorite = favorites.some(
                (item) => item.recitationCode === recording.code && item.surahId === selectedSurah,
              );
              const isCurrent =
                track?.provider === "mp3quran" &&
                track.recitationCode === recording.code &&
                track.surahId === selectedSurah;
              const riwayah = recording.riwayahs
                .map((item) => item.name)
                .filter(Boolean)
                .join("، ");
              return (
                <article
                  className={`audio-recording-card${isCurrent ? " is-current" : ""}`}
                  key={recording.code}
                >
                  <div className="audio-reciter-avatar" aria-hidden="true">
                    {recording.reciter.name.charAt(0)}
                  </div>
                  <div className="audio-recording-info">
                    <h3>{recording.reciter.name}</h3>
                    <p>{recording.reciter.name_latin}</p>
                    <div className="audio-recording-tags">
                      <span>
                        {riwayah ||
                          text("الرواية غير محددة من المصدر", "Riwayah not specified by source")}
                      </span>
                      <span>{recordingStyle(recording.style, interfaceLanguage)}</span>
                    </div>
                  </div>
                  <div className="audio-recording-actions">
                    <button
                      type="button"
                      className={`icon-btn favorite-btn${favorite ? " saved" : ""}`}
                      aria-label={
                        favorite
                          ? text("إزالة من المفضلة", "Remove from favorites")
                          : text("إضافة إلى المفضلة", "Add to favorites")
                      }
                      aria-pressed={favorite}
                      title={
                        favorite
                          ? text("إزالة من المفضلة", "Remove from favorites")
                          : text("إضافة إلى المفضلة", "Add to favorites")
                      }
                      onClick={() => toggleFavorite(recording)}
                    >
                      <Heart size={17} fill={favorite ? "currentColor" : "none"} />
                    </button>
                    <button
                      type="button"
                      className="button button--green audio-recording-play"
                      disabled={playerLoading}
                      aria-label={`${text("تشغيل", "Play")} ${recording.reciter.name}`}
                      onClick={() => void playRecitation(makeSelection(recording), selectedSurah)}
                    >
                      {playerLoading && isCurrent ? (
                        <LoaderCircle size={16} className="spin" />
                      ) : (
                        <Play size={15} fill="currentColor" />
                      )}
                      <span>{text("استمع", "Listen")}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <p className="source-note audio-library-credit">
          {text(
            "الصوت يُبث مباشرة من MP3Quran.net ويُعرض اعتماد المصدر مع كل مشغّل. لا تُنسخ الملفات ولا يُعاد استضافتها.",
            "Audio streams directly from MP3Quran.net, with source credit in the player. Noor does not copy or re-host audio files.",
          )}{" "}
          <a href="https://docs.mp3quran.net/" target="_blank" rel="noreferrer">
            MP3Quran API
          </a>
          {" · "}
          <a href="https://www.mp3quran.net/eng/privacy" target="_blank" rel="noreferrer">
            {text("حقوق الاستخدام", "Usage terms")}
          </a>
        </p>
      </section>
    </div>
  );
}
