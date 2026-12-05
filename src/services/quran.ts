import type { Chapter, Reciter, Verse } from "../types";
import { getOfflineChapter, saveOfflineChapter } from "./quranOffline";

const API = "https://api.quran.com/api/v4";
const TRANSLATION_ID: Record<"en" | "fr", number> = { en: 20, fr: 31 };

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Quran source returned ${response.status}`);
  return response.json() as Promise<T>;
}

export async function fetchChapters(): Promise<Chapter[]> {
  const result = await getJson<{ chapters: Chapter[] }>(`${API}/chapters?language=en`);
  return result.chapters;
}

export async function fetchChapterVerses(
  chapterId: number,
  language: "en" | "fr" = "en",
): Promise<Verse[]> {
  try {
    const result = await getJson<{ verses: Verse[] }>(
      `${API}/verses/by_chapter/${chapterId}?language=en&words=false&translations=${TRANSLATION_ID[language]}&fields=text_uthmani&per_page=300`,
    );
    void saveOfflineChapter(chapterId, result.verses).catch(() => undefined);
    return result.verses;
  } catch (error) {
    if (language === "en") {
      const cached = await getOfflineChapter(chapterId).catch(() => null);
      if (cached) return cached;
    }
    throw error;
  }
}

export type QuranSearchResult = { verse_key: string; text: string; verse_id?: number };

export async function searchQuran(
  query: string,
  signal?: AbortSignal,
): Promise<QuranSearchResult[]> {
  const params = new URLSearchParams({ q: query, size: "20", language: "en" });
  const response = await fetch(`${API}/search?${params}`, { signal });
  if (!response.ok) throw new Error(`Quran search returned ${response.status}`);
  const result = (await response.json()) as { search?: { results?: QuranSearchResult[] } };
  return result.search?.results ?? [];
}

export async function fetchReciters(): Promise<Reciter[]> {
  const result = await getJson<{
    recitations: Array<{ id: number; reciter_name: string; style?: string | null }>;
  }>(`${API}/resources/recitations?language=en`);
  return result.recitations.map((reciter) => ({
    id: reciter.id,
    name: reciter.reciter_name,
    style: reciter.style,
  }));
}

export async function fetchChapterAudio(reciterId: number, chapterId: number): Promise<string> {
  const result = await getJson<{ audio_file?: { audio_url?: string } }>(
    `${API}/chapter_recitations/${reciterId}/${chapterId}`,
  );
  const url = result.audio_file?.audio_url;
  if (!url || !url.startsWith("https://"))
    throw new Error("No audio recording is available for this selection.");
  return url;
}

export function cleanTranslation(text: string): string {
  return text
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .trim();
}
