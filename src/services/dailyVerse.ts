import type { Chapter, Verse } from "../types";
import { readStorage, writeStorage } from "./storage";
import { cleanTranslation, fetchChapterVerses } from "./quran";

const DAILY_VERSE_CACHE_KEY = "noor.dailyVerse";
const VERSE_CYCLE_START = Date.UTC(2025, 0, 1);
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export type DailyVerseReference = {
  chapterId: number;
  verseNumber: number;
};

export type DailyVerseResult = DailyVerseReference & {
  date: string;
  verse: Verse;
  surahNameArabic: string;
  surahNameEnglish: string;
  isFallback: boolean;
};

type CachedDailyVerse = DailyVerseResult;

const fallbackVerse: Verse = {
  id: 94_005,
  verse_number: 5,
  verse_key: "94:5",
  text_uthmani: "فَإِنَّ مَعَ الْعُسْرِ يُسْرًا",
  translations: [{ text: "For indeed, with hardship [will be] ease." }],
};

export function getLocalDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function dayNumber(dateKey: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return null;
  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const timestamp = Date.UTC(year, month - 1, day);
  const parsed = new Date(timestamp);
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    return null;
  }
  return Math.floor((timestamp - VERSE_CYCLE_START) / MS_PER_DAY);
}

export function selectDailyVerseReference(
  chapters: Chapter[],
  dateKey: string,
): DailyVerseReference | null {
  const date = dayNumber(dateKey);
  const orderedChapters = [...chapters]
    .filter((chapter) => Number.isInteger(chapter.id) && Number.isInteger(chapter.verses_count))
    .sort((left, right) => left.id - right.id);
  const totalVerses = orderedChapters.reduce(
    (total, chapter) => total + Math.max(0, chapter.verses_count),
    0,
  );
  if (date === null || totalVerses === 0) return null;

  let verseIndex = ((date % totalVerses) + totalVerses) % totalVerses;
  for (const chapter of orderedChapters) {
    if (verseIndex < chapter.verses_count) {
      return { chapterId: chapter.id, verseNumber: verseIndex + 1 };
    }
    verseIndex -= chapter.verses_count;
  }
  return null;
}

function isValidCachedVerse(value: unknown, dateKey: string): value is CachedDailyVerse {
  if (typeof value !== "object" || value === null) return false;
  const cached = value as Partial<CachedDailyVerse>;
  return (
    cached.date === dateKey &&
    Number.isInteger(cached.chapterId) &&
    Number.isInteger(cached.verseNumber) &&
    cached.verse?.verse_key === `${cached.chapterId}:${cached.verseNumber}` &&
    Boolean(cached.verse.text_uthmani?.trim()) &&
    Boolean(cached.verse.translations?.[0]?.text?.trim()) &&
    typeof cached.surahNameArabic === "string" &&
    typeof cached.surahNameEnglish === "string" &&
    cached.isFallback === false
  );
}

function verifiedFallback(date: string, chapters: Chapter[]): DailyVerseResult {
  const fallbackChapter = chapters.find((chapter) => chapter.id === 94);
  return {
    date,
    chapterId: 94,
    verseNumber: 5,
    verse: fallbackVerse,
    surahNameArabic: fallbackChapter?.name_arabic ?? "الشرح",
    surahNameEnglish: fallbackChapter?.name_simple ?? "Ash-Sharh",
    isFallback: true,
  };
}

export async function fetchDailyVerse(
  chapters: Chapter[],
  dateKey = getLocalDateKey(),
): Promise<DailyVerseResult> {
  const reference = selectDailyVerseReference(chapters, dateKey);
  if (!reference) return verifiedFallback(dateKey, chapters);

  const cached = readStorage<unknown>(DAILY_VERSE_CACHE_KEY, null);
  if (
    isValidCachedVerse(cached, dateKey) &&
    cached.chapterId === reference.chapterId &&
    cached.verseNumber === reference.verseNumber
  ) {
    return cached;
  }

  const chapter = chapters.find((item) => item.id === reference.chapterId);
  if (!chapter) return verifiedFallback(dateKey, chapters);

  try {
    const verses = await fetchChapterVerses(reference.chapterId);
    const verse = verses.find((item) => item.verse_number === reference.verseNumber);
    if (!verse?.text_uthmani?.trim() || !verse.translations?.[0]?.text?.trim()) {
      return verifiedFallback(dateKey, chapters);
    }

    const result: DailyVerseResult = {
      ...reference,
      date: dateKey,
      verse,
      surahNameArabic: chapter.name_arabic,
      surahNameEnglish: chapter.name_simple,
      isFallback: false,
    };
    writeStorage(DAILY_VERSE_CACHE_KEY, result);
    return result;
  } catch {
    return verifiedFallback(dateKey, chapters);
  }
}

export function getDailyVerseTranslation(verse: Verse): string {
  const translation = verse.translations?.[0]?.text;
  return translation ? cleanTranslation(translation) : "";
}
