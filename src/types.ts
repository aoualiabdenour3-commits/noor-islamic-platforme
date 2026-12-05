export type Chapter = {
  id: number;
  name_arabic: string;
  name_simple: string;
  verses_count: number;
  revelation_place: "makkah" | "madinah";
  translated_name: { name: string };
};

export type Verse = {
  id: number;
  verse_number: number;
  verse_key: string;
  text_uthmani: string;
  page_number?: number;
  translations?: Array<{ text: string }>;
};

export type VerseBookmark = {
  key: string;
  arabic: string;
  translation: string;
  surahName: string;
  collection?: string;
  note?: string;
};

export type PlayerTrack = {
  reciterId: number;
  reciterName: string;
  surahId: number;
  surahName: string;
  url: string;
};

export type AudioResumeEntry = PlayerTrack & {
  position: number;
};

export type Reciter = {
  id: number;
  name: string;
  style?: string | null;
};
