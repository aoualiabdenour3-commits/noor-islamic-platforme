import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { prayers } from "../data/content";
import { getLocalDate, getSavedPrayerLocation } from "../services/prayer";
import { fetchChapterAudio, fetchChapters } from "../services/quran";
import { audioResumeKey, fetchRecitationAudio, QuranAudioApiError } from "../services/quranAudio";
import { readStorage, writeStorage } from "../services/storage";
import type {
  AudioResumeEntry,
  Chapter,
  PlayerTrack,
  QuranAudioSelection,
  VerseBookmark,
} from "../types";
import { useLanguage } from "../i18n/LanguageContext";
import { useAuth } from "./AuthContext";
import {
  recordNoorActivity,
  fetchSyncedBookmarks,
  fetchSyncedReadingProgress,
  syncBookmark,
  syncQuranSurahs,
  syncReadingProgress,
} from "../services/backend";

type ReadingProgress = { surahId: number; verse: number };
type PrayerMarks = Record<string, string[]>;
type AppContextValue = {
  chapters: Chapter[];
  chaptersLoading: boolean;
  chaptersError: string;
  language: "en" | "ar";
  setLanguage: (language: "en" | "ar") => void;
  darkMode: boolean;
  setDarkMode: (value: boolean) => void;
  displayName: string;
  setDisplayName: (name: string) => void;
  bookmarks: VerseBookmark[];
  toggleBookmark: (bookmark: VerseBookmark) => void;
  progress: ReadingProgress;
  saveProgress: (surahId: number, verse: number) => void;
  prayerMarks: PrayerMarks;
  togglePrayer: (prayer: string) => void;
  favorites: number[];
  toggleFavorite: (reciterId: number) => void;
  fontSize: number;
  setFontSize: (size: number) => void;
  track: PlayerTrack | null;
  playerLoading: boolean;
  playerError: string;
  isPlaying: boolean;
  setIsPlaying: (playing: boolean) => void;
  resumePosition: number | null;
  setResumePosition: (position: number | null) => void;
  playChapter: (reciterId: number, reciterName: string, surahId: number) => Promise<void>;
  playRecitation: (selection: QuranAudioSelection, surahId: number) => Promise<void>;
  playAdjacent: (direction: -1 | 1) => void;
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const { language, setLanguage, t } = useLanguage();
  const { user } = useAuth();
  const translateRef = useRef(t);
  translateRef.current = t;
  const skipInitialPersist = useRef(false);
  if (typeof window !== "undefined" && !skipInitialPersist.current) {
    try {
      skipInitialPersist.current = sessionStorage.getItem("noor.clear-data-on-reload") === "1";
    } catch {
      /* Storage can be disabled by the browser. */
    }
  }
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [chaptersLoading, setChaptersLoading] = useState(true);
  const [chaptersError, setChaptersError] = useState("");
  const [darkMode, setDarkModeState] = useState(() => readStorage("noor.darkMode", false));
  const [displayName, setDisplayNameState] = useState(() => readStorage("noor.displayName", ""));
  const [bookmarks, setBookmarks] = useState<VerseBookmark[]>(() =>
    readStorage("noor.bookmarks", []),
  );
  const [progress, setProgress] = useState<ReadingProgress>(() =>
    readStorage("noor.progress", { surahId: 1, verse: 1 }),
  );
  const [prayerMarks, setPrayerMarks] = useState<PrayerMarks>(() =>
    readStorage("noor.prayers", {}),
  );
  const [favorites, setFavorites] = useState<number[]>(() => readStorage("noor.favorites", []));
  const [fontSize, setFontSizeState] = useState(() => readStorage("noor.fontSize", 30));
  const [track, setTrack] = useState<PlayerTrack | null>(null);
  const [playerLoading, setPlayerLoading] = useState(false);
  const [playerError, setPlayerError] = useState("");
  const [isPlaying, setIsPlaying] = useState(false);
  const [resumePosition, setResumePosition] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    fetchChapters()
      .then((data) => {
        if (active) {
          setChapters(data);
          if (user) void syncQuranSurahs(data);
        }
      })
      .catch(() => {
        if (active) setChaptersError(translateRef.current("chaptersLoadError"));
      })
      .finally(() => {
        if (active) setChaptersLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    void fetchSyncedBookmarks(user.id).then(({ data }) => {
      if (!active || data.length === 0) return;
      setBookmarks((current) => {
        const merged = new Map(current.map((item) => [item.key, item]));
        data.forEach((item) => {
          const key = `${item.surahId}:${item.ayahNumber}`;
          if (!merged.has(key)) {
            const chapter = chapters.find((entry) => entry.id === item.surahId);
            merged.set(key, {
              key,
              arabic: "",
              translation: "",
              surahName: chapter?.name_arabic ?? String(item.surahId),
              collection: item.collection,
              note: item.note,
            });
          }
        });
        return [...merged.values()];
      });
    });
    void fetchSyncedReadingProgress(user.id).then(({ data }) => {
      if (!active || data.length === 0) return;
      setProgress((current) => {
        const recent = data[0];
        if (!recent) return current;
        return recent.surahId === current.surahId
          ? { surahId: current.surahId, verse: Math.max(current.verse, recent.ayahNumber) }
          : { surahId: recent.surahId, verse: recent.ayahNumber };
      });
    });
    return () => {
      active = false;
    };
  }, [chapters, user]);

  useEffect(() => {
    document.documentElement.dataset.theme = darkMode ? "dark" : "light";
  }, [darkMode]);
  useEffect(() => {
    if (skipInitialPersist.current) {
      skipInitialPersist.current = false;
      sessionStorage.removeItem("noor.clear-data-on-reload");
      return;
    }
    writeStorage("noor.darkMode", darkMode);
    writeStorage("noor.displayName", displayName);
    writeStorage("noor.bookmarks", bookmarks);
    writeStorage("noor.progress", progress);
    writeStorage("noor.prayers", prayerMarks);
    writeStorage("noor.favorites", favorites);
    writeStorage("noor.fontSize", fontSize);
  }, [darkMode, displayName, bookmarks, progress, prayerMarks, favorites, fontSize]);

  const toggleBookmark = useCallback(
    (bookmark: VerseBookmark) => {
      const wasSaved = bookmarks.some((item) => item.key === bookmark.key);
      setBookmarks((current) =>
        current.some((item) => item.key === bookmark.key)
          ? current.filter((item) => item.key !== bookmark.key)
          : [bookmark, ...current],
      );
      if (user) void syncBookmark(user.id, bookmark, !wasSaved);
    },
    [bookmarks, user],
  );

  const saveProgress = useCallback(
    (surahId: number, verse: number) => {
      setProgress({ surahId, verse });
      if (user) void syncReadingProgress(user.id, surahId, verse);
    },
    [user],
  );

  const togglePrayer = useCallback(
    (prayer: string) => {
      const today = getLocalDate(new Date(), getSavedPrayerLocation().timezone);
      const alreadyCompleted = (prayerMarks[today] ?? []).includes(prayer);
      setPrayerMarks((current) => {
        const currentDay = current[today] ?? [];
        return {
          ...current,
          [today]: currentDay.includes(prayer)
            ? currentDay.filter((name) => name !== prayer)
            : [...currentDay, prayer],
        };
      });
      if (!alreadyCompleted && user && prayers.some((name) => name === prayer)) {
        void recordNoorActivity("prayer_completed", `prayer:${prayer}`, { prayer }).then(
          ({ error }) => {
            if (error) console.error("Could not record completed prayer activity.", error.code);
          },
        );
      }
    },
    [prayerMarks, user],
  );

  const toggleFavorite = useCallback((reciterId: number) => {
    setFavorites((current) =>
      current.includes(reciterId)
        ? current.filter((id) => id !== reciterId)
        : [...current, reciterId],
    );
  }, []);

  const playChapter = useCallback(
    async (reciterId: number, reciterName: string, surahId: number) => {
      const chapter = chapters.find((item) => item.id === surahId);
      if (!chapter) {
        setPlayerError(t("audioChapterUnavailable"));
        return;
      }
      setPlayerLoading(true);
      setPlayerError("");
      setResumePosition(null);
      setIsPlaying(false);
      try {
        const url = await fetchChapterAudio(reciterId, surahId);
        const nextTrack = {
          reciterId,
          reciterName,
          surahId,
          surahName: chapter.name_simple,
          url,
          provider: "quran.com" as const,
          creditText: "Quran.com",
          creditUrl: "https://quran.com/",
        };
        setTrack(nextTrack);
        const saved = readStorage<Record<string, AudioResumeEntry>>("noor.audioResume", {});
        const resume = saved[audioResumeKey(nextTrack)];
        if (resume?.reciterId === reciterId && resume.url === url && resume.position > 5) {
          setResumePosition(resume.position);
        }
        setIsPlaying(true);
      } catch {
        setPlayerError(t("audioLoadError"));
      } finally {
        setPlayerLoading(false);
      }
    },
    [chapters, t],
  );

  const playRecitation = useCallback(
    async (selection: QuranAudioSelection, surahId: number) => {
      const chapter = chapters.find((item) => item.id === surahId);
      if (!chapter || !selection.availableSurahs.includes(surahId)) {
        setPlayerError(t("audioChapterUnavailable"));
        return;
      }
      setPlayerLoading(true);
      setPlayerError("");
      setResumePosition(null);
      setIsPlaying(false);
      try {
        const url = await fetchRecitationAudio(selection.recitationCode, surahId);
        const nextTrack: PlayerTrack = {
          provider: "mp3quran",
          reciterCode: selection.reciterCode,
          reciterName: selection.reciterName,
          recitationCode: selection.recitationCode,
          riwayahName: selection.riwayahName,
          style: selection.style,
          availableSurahs: selection.availableSurahs,
          surahId,
          surahName: language === "ar" ? chapter.name_arabic : chapter.translated_name.name,
          url,
          creditText: "MP3Quran.net",
          creditUrl: selection.creditUrl,
        };
        setTrack(nextTrack);
        const saved = readStorage<Record<string, AudioResumeEntry>>("noor.audioResume", {});
        const resume = saved[audioResumeKey(nextTrack)];
        if (resume?.url === url && resume.position > 5) setResumePosition(resume.position);
        setIsPlaying(true);
      } catch (error) {
        if (error instanceof QuranAudioApiError && error.status === 404) {
          setPlayerError(t("audioTrackMissing"));
        } else if (error instanceof QuranAudioApiError && error.status === 429) {
          setPlayerError(t("audioProviderBusy"));
        } else if (error instanceof QuranAudioApiError && error.status === 503) {
          setPlayerError(t("audioSourceMaintenance"));
        } else {
          setPlayerError(t("audioLoadError"));
        }
      } finally {
        setPlayerLoading(false);
      }
    },
    [chapters, language, t],
  );

  const playAdjacent = useCallback(
    (direction: -1 | 1) => {
      if (!track) return;
      if (track.provider === "mp3quran" && track.recitationCode) {
        const available = track.availableSurahs ?? [];
        const nextId = available
          .filter((surahId) =>
            direction === 1 ? surahId > track.surahId : surahId < track.surahId,
          )
          .sort((a, b) => (direction === 1 ? a - b : b - a))[0];
        if (nextId) {
          void playRecitation(
            {
              reciterCode: track.reciterCode ?? "",
              reciterName: track.reciterName,
              recitationCode: track.recitationCode,
              riwayahName: track.riwayahName ?? "",
              style: track.style ?? null,
              availableSurahs: available,
              creditUrl: track.creditUrl ?? "https://www.mp3quran.net/eng",
            },
            nextId,
          );
        }
        return;
      }
      const nextId = Math.min(114, Math.max(1, track.surahId + direction));
      if (nextId !== track.surahId && track.reciterId !== undefined) {
        void playChapter(track.reciterId, track.reciterName, nextId);
      }
    },
    [playChapter, playRecitation, track],
  );

  const value = useMemo<AppContextValue>(
    () => ({
      chapters,
      chaptersLoading,
      chaptersError,
      language,
      setLanguage,
      darkMode,
      setDarkMode: setDarkModeState,
      displayName,
      setDisplayName: setDisplayNameState,
      bookmarks,
      toggleBookmark,
      progress,
      saveProgress,
      prayerMarks,
      togglePrayer,
      favorites,
      toggleFavorite,
      fontSize,
      setFontSize: setFontSizeState,
      track,
      playerLoading,
      playerError,
      isPlaying,
      setIsPlaying,
      resumePosition,
      setResumePosition,
      playChapter,
      playRecitation,
      playAdjacent,
    }),
    [
      bookmarks,
      chapters,
      chaptersError,
      chaptersLoading,
      darkMode,
      displayName,
      favorites,
      fontSize,
      isPlaying,
      language,
      setLanguage,
      playAdjacent,
      playChapter,
      playRecitation,
      playerError,
      playerLoading,
      prayerMarks,
      progress,
      resumePosition,
      track,
      toggleBookmark,
      toggleFavorite,
      togglePrayer,
      saveProgress,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error("useApp must be used inside AppProvider");
  return context;
}

export function getTodayPrayerMarks(marks: PrayerMarks): string[] {
  return marks[getLocalDate(new Date(), getSavedPrayerLocation().timezone)] ?? [];
}

export function getPrayerProgress(marks: PrayerMarks): number {
  return Math.round((getTodayPrayerMarks(marks).length / prayers.length) * 100);
}
