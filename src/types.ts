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
  reciterId?: number;
  reciterName: string;
  surahId: number;
  surahName: string;
  url: string;
  provider?: "quran.com" | "mp3quran";
  reciterCode?: string;
  recitationCode?: string;
  riwayahName?: string;
  style?: string | null;
  availableSurahs?: number[];
  creditText?: string;
  creditUrl?: string;
  reciterPhotoUrl?: string | null;
};

export type AudioResumeEntry = PlayerTrack & {
  position: number;
};

export type Reciter = {
  id: number;
  name: string;
  style?: string | null;
};

export type QuranAudioRecording = {
  id: number;
  code: string;
  reciter: { id: number; code: string; name: string; name_latin?: string };
  riwayahs: Array<{ code: string; qiraah?: string; name?: string }>;
  style: string | null;
  coverage: { complete: boolean; surahs: number[] };
  updated_at: string;
};

export type QuranAudioSelection = {
  reciterCode: string;
  reciterName: string;
  recitationCode: string;
  riwayahName: string;
  style: string | null;
  availableSurahs: number[];
  creditUrl: string;
};
