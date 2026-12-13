import type { PlayerTrack, QuranAudioRecording } from "../types";

const API = "https://api.mp3quran.net/v4";
const CATALOG_CACHE_MS = 15 * 60 * 1000;

const catalogCache = new Map<string, { savedAt: number; records: QuranAudioRecording[] }>();
const catalogRequests = new Map<string, Promise<QuranAudioRecording[]>>();

export class QuranAudioApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    readonly retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = "QuranAudioApiError";
  }
}

async function requestData<T>(url: string): Promise<T> {
  const response = await fetch(url, { headers: { Accept: "application/json" } });
  if (!response.ok) {
    const retryAfter = Number(response.headers.get("Retry-After"));
    let detail = "";
    try {
      const body = (await response.json()) as { error?: { message?: string } };
      detail = body.error?.message ?? "";
    } catch {
      // A status and retry hint are enough when the provider sends no JSON error body.
    }
    throw new QuranAudioApiError(
      detail || `MP3Quran returned ${response.status}.`,
      response.status,
      Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : undefined,
    );
  }
  return (await response.json()) as T;
}

export async function fetchQuranAudioCatalog(language: "ar" | "en") {
  const cached = catalogCache.get(language);
  if (cached && Date.now() - cached.savedAt < CATALOG_CACHE_MS) return cached.records;

  const ongoing = catalogRequests.get(language);
  if (ongoing) return ongoing;

  const query = new URLSearchParams({ all: "true", locale: language });
  const request = requestData<{ data?: QuranAudioRecording[] }>(
    `${API}/recitations?${query.toString()}`,
  )
    .then((result) => {
      if (!Array.isArray(result.data))
        throw new QuranAudioApiError("The audio catalog was invalid.");
      catalogCache.set(language, { savedAt: Date.now(), records: result.data });
      return result.data;
    })
    .catch((error: unknown) => {
      if (cached) return cached.records;
      throw error;
    })
    .finally(() => catalogRequests.delete(language));
  catalogRequests.set(language, request);
  return request;
}

export function recordingsForSurah(records: QuranAudioRecording[], surahId: number) {
  return records.filter(
    (recording) =>
      Number.isInteger(surahId) &&
      surahId >= 1 &&
      surahId <= 114 &&
      recording.coverage.surahs.includes(surahId),
  );
}

export function audioResumeKey(track: PlayerTrack) {
  return track.provider === "mp3quran"
    ? `${track.recitationCode ?? track.reciterCode ?? "recording"}:${track.surahId}`
    : String(track.surahId);
}

export async function fetchRecitationAudio(recitationCode: string, surahId: number) {
  if (!Number.isInteger(surahId) || surahId < 1 || surahId > 114) {
    throw new QuranAudioApiError("Surah number must be between 1 and 114.", 400);
  }
  const codePath = recitationCode.split("/").map(encodeURIComponent).join("/");
  const result = await requestData<{
    data?: { files?: { original?: { url?: string } } };
  }>(`${API}/recitations/${codePath}/surahs/${surahId}`);
  const url = result.data?.files?.original?.url;
  if (!url || new URL(url).protocol !== "https:") {
    throw new QuranAudioApiError("The provider did not return a secure recording URL.");
  }
  return url;
}
