import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { prayers } from "../data/content";
import { getLocalDate, getSavedPrayerLocation } from "../services/prayer";
import { fetchChapterAudio, fetchChapters } from "../services/quran";
import { readStorage, writeStorage } from "../services/storage";
import type { Chapter, PlayerTrack, VerseBookmark } from "../types";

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
  playChapter: (reciterId: number, reciterName: string, surahId: number) => Promise<void>;
  playAdjacent: (direction: -1 | 1) => void;
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [chaptersLoading, setChaptersLoading] = useState(true);
  const [chaptersError, setChaptersError] = useState("");
  const [language, setLanguageState] = useState<"en" | "ar">("ar");
  const [darkMode, setDarkModeState] = useState(() => readStorage("noor.darkMode", false));
  const [displayName, setDisplayNameState] = useState(() => readStorage("noor.displayName", "Amina"));
  const [bookmarks, setBookmarks] = useState<VerseBookmark[]>(() => readStorage("noor.bookmarks", []));
  const [progress, setProgress] = useState<ReadingProgress>(() => readStorage("noor.progress", { surahId: 1, verse: 1 }));
  const [prayerMarks, setPrayerMarks] = useState<PrayerMarks>(() => readStorage("noor.prayers", {}));
  const [favorites, setFavorites] = useState<number[]>(() => readStorage("noor.favorites", []));
  const [fontSize, setFontSizeState] = useState(() => readStorage("noor.fontSize", 30));
  const [track, setTrack] = useState<PlayerTrack | null>(null);
  const [playerLoading, setPlayerLoading] = useState(false);
  const [playerError, setPlayerError] = useState("");
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    let active = true;
    fetchChapters()
      .then((data) => {
        if (active) setChapters(data);
      })
      .catch(() => {
        if (active) setChaptersError("Surah list could not be loaded. Check your connection and try again.");
      })
      .finally(() => {
        if (active) setChaptersLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = darkMode ? "dark" : "light";
  }, [darkMode]);
  useEffect(() => writeStorage("noor.language", language), [language]);
  useEffect(() => writeStorage("noor.darkMode", darkMode), [darkMode]);
  useEffect(() => writeStorage("noor.displayName", displayName), [displayName]);
  useEffect(() => writeStorage("noor.bookmarks", bookmarks), [bookmarks]);
  useEffect(() => writeStorage("noor.progress", progress), [progress]);
  useEffect(() => writeStorage("noor.prayers", prayerMarks), [prayerMarks]);
  useEffect(() => writeStorage("noor.favorites", favorites), [favorites]);
  useEffect(() => writeStorage("noor.fontSize", fontSize), [fontSize]);

  const toggleBookmark = useCallback((bookmark: VerseBookmark) => {
    setBookmarks((current) =>
      current.some((item) => item.key === bookmark.key)
        ? current.filter((item) => item.key !== bookmark.key)
        : [bookmark, ...current],
    );
  }, []);

  const saveProgress = useCallback((surahId: number, verse: number) => {
    setProgress({ surahId, verse });
  }, []);

  const togglePrayer = useCallback((prayer: string) => {
    const today = getLocalDate(new Date(), getSavedPrayerLocation().timezone);
    setPrayerMarks((current) => {
      const currentDay = current[today] ?? [];
      return {
        ...current,
        [today]: currentDay.includes(prayer)
          ? currentDay.filter((name) => name !== prayer)
          : [...currentDay, prayer],
      };
    });
  }, []);

  const toggleFavorite = useCallback((reciterId: number) => {
    setFavorites((current) =>
      current.includes(reciterId) ? current.filter((id) => id !== reciterId) : [...current, reciterId],
    );
  }, []);

  const playChapter = useCallback(
    async (reciterId: number, reciterName: string, surahId: number) => {
      const chapter = chapters.find((item) => item.id === surahId);
      if (!chapter) {
        setPlayerError("Surah details are not available yet.");
        return;
      }
      setPlayerLoading(true);
      setPlayerError("");
      setIsPlaying(false);
      try {
        const url = await fetchChapterAudio(reciterId, surahId);
        setTrack({ reciterId, reciterName, surahId, surahName: chapter.name_simple, url });
        setIsPlaying(true);
      } catch {
        setPlayerError("This recording could not be loaded. Please try another reciter or Surah.");
      } finally {
        setPlayerLoading(false);
      }
    },
    [chapters],
  );

  const playAdjacent = useCallback(
    (direction: -1 | 1) => {
      if (!track) return;
      const nextId = Math.min(114, Math.max(1, track.surahId + direction));
      if (nextId !== track.surahId) void playChapter(track.reciterId, track.reciterName, nextId);
    },
    [playChapter, track],
  );

  const value = useMemo<AppContextValue>(
    () => ({
      chapters,
      chaptersLoading,
      chaptersError,
      language,
      setLanguage: setLanguageState,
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
      playChapter,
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
      playAdjacent,
      playChapter,
      playerError,
      playerLoading,
      prayerMarks,
      progress,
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
