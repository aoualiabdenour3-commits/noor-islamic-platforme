import type { Chapter, Reciter, Verse } from "../types";

const API = "https://api.quran.com/api/v4";
const TRANSLATION_ID = 20;

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Quran source returned ${response.status}`);
  return response.json() as Promise<T>;
}

export async function fetchChapters(): Promise<Chapter[]> {
  const result = await getJson<{ chapters: Chapter[] }>(`${API}/chapters?language=en`);
  return result.chapters;
}

export async function fetchChapterVerses(chapterId: number): Promise<Verse[]> {
  const result = await getJson<{ verses: Verse[] }>(
    `${API}/verses/by_chapter/${chapterId}?language=en&words=false&translations=${TRANSLATION_ID}&fields=text_uthmani&per_page=300`,
  );
  return result.verses;
}

export async function fetchReciters(): Promise<Reciter[]> {
  const result = await getJson<{ recitations: Array<{ id: number; reciter_name: string; style?: string | null }> }>(
    `${API}/resources/recitations?language=en`,
  );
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
  if (!url || !url.startsWith("https://")) throw new Error("No audio recording is available for this selection.");
  return url;
}

export function cleanTranslation(text: string): string {
  return text.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").trim();
}
