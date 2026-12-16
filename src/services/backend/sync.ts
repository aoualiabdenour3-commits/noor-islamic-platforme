import type { Chapter, VerseBookmark } from "../../types";
import { requireSupabase } from "../../lib/supabase";
import { toBackendError, type BackendError } from "./errors";
import type { PrayerAdjustments, PrayerLocation } from "../prayer";
import type { AdhanSettings } from "../adhan";

export type SyncResult = { error: BackendError | null };

export type SyncedBookmark = {
  surahId: number;
  ayahNumber: number;
  collection: string;
  note: string;
};

export type SyncedReadingProgress = {
  surahId: number;
  ayahNumber: number;
};

export async function fetchSyncedBookmarks(
  userId: string,
): Promise<{ data: SyncedBookmark[]; error: BackendError | null }> {
  try {
    const result = await requireSupabase()
      .from("quran_bookmarks")
      .select("surah_id, ayah_number, collection_name, note")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false });
    if (result.error) {
      if (result.error.code === "PGRST205" || result.error.code === "42P01") {
        return { data: [], error: null };
      }
      return { data: [], error: toBackendError(result.error) };
    }
    return {
      data: (result.data ?? []).map((row) => ({
        surahId: Number(row.surah_id),
        ayahNumber: Number(row.ayah_number),
        collection: typeof row.collection_name === "string" ? row.collection_name : "مفضلاتي",
        note: typeof row.note === "string" ? row.note : "",
      })),
      error: null,
    };
  } catch (error) {
    return { data: [], error: toBackendError(error) };
  }
}

export async function fetchSyncedReadingProgress(
  userId: string,
): Promise<{ data: SyncedReadingProgress[]; error: BackendError | null }> {
  try {
    const result = await requireSupabase()
      .from("quran_reading_progress")
      .select("surah_id, last_ayah_number")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false });
    if (result.error) {
      if (result.error.code === "PGRST205" || result.error.code === "42P01") {
        return { data: [], error: null };
      }
      return { data: [], error: toBackendError(result.error) };
    }
    return {
      data: (result.data ?? []).map((row) => ({
        surahId: Number(row.surah_id),
        ayahNumber: Number(row.last_ayah_number),
      })),
      error: null,
    };
  } catch (error) {
    return { data: [], error: toBackendError(error) };
  }
}

export async function syncQuranSurahs(chapters: Chapter[]): Promise<SyncResult> {
  try {
    const client = requireSupabase();
    const result = await client.from("quran_surahs").upsert(
      chapters.map((chapter) => ({
        id: chapter.id,
        name_arabic: chapter.name_arabic,
        name_simple: chapter.name_simple,
        translated_name: chapter.translated_name.name,
        verses_count: chapter.verses_count,
        revelation_place: chapter.revelation_place,
        provider_metadata: { provider: "quran.com" },
      })),
      { onConflict: "id" },
    );
    if (result.error) {
      if (result.error.code === "PGRST205" || result.error.code === "42P01") {
        return { error: null };
      }
      return { error: toBackendError(result.error) };
    }
    return { error: null };
  } catch (error) {
    return { error: toBackendError(error) };
  }
}

export async function syncReadingProgress(
  userId: string,
  surahId: number,
  ayahNumber: number,
): Promise<SyncResult> {
  try {
    const result = await requireSupabase().from("quran_reading_progress").upsert(
      {
        user_id: userId,
        surah_id: surahId,
        last_ayah_number: ayahNumber,
        reading_status: "in_progress",
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,surah_id" },
    );
    if (result.error) {
      if (result.error.code === "PGRST205" || result.error.code === "42P01") {
        return { error: null };
      }
      return { error: toBackendError(result.error) };
    }
    return { error: null };
  } catch (error) {
    return { error: toBackendError(error) };
  }
}

export async function syncBookmark(
  userId: string,
  bookmark: VerseBookmark,
  saved: boolean,
): Promise<SyncResult> {
  try {
    const [surahText, ayahText] = bookmark.key.split(":");
    const surahId = Number(surahText);
    const ayahNumber = Number(ayahText);
    const client = requireSupabase();
    if (!saved) {
      const result = await client
        .from("quran_bookmarks")
        .delete()
        .eq("user_id", userId)
        .eq("surah_id", surahId)
        .eq("ayah_number", ayahNumber);
      return { error: result.error ? toBackendError(result.error) : null };
    }
    const result = await client.from("quran_bookmarks").upsert(
      {
        user_id: userId,
        surah_id: surahId,
        ayah_number: ayahNumber,
        collection_name: bookmark.collection || "مفضلاتي",
        note: bookmark.note?.trim() || null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,surah_id,ayah_number" },
    );
    if (result.error) {
      if (result.error.code === "PGRST205" || result.error.code === "42P01") {
        return { error: null };
      }
      return { error: toBackendError(result.error) };
    }
    return { error: null };
  } catch (error) {
    return { error: toBackendError(error) };
  }
}

export async function syncPrayerPreferences(
  userId: string,
  location: PrayerLocation,
  method: number,
  adjustments: PrayerAdjustments,
  adhan?: AdhanSettings,
): Promise<SyncResult> {
  try {
    const client = requireSupabase();
    const preferences = await client.from("prayer_preferences").upsert(
      {
        user_id: userId,
        calculation_method: method,
        adjustments,
        updated_at: new Date().toISOString(),
        ...(adhan
          ? {
              adhan_enabled: adhan.enabled,
              adhan_automatic_playback: adhan.automaticPlayback,
              adhan_mode: adhan.mode,
              adhan_minutes_before: adhan.minutesBefore,
              adhan_vibration: adhan.vibration,
              adhan_prayers: adhan.prayers,
              adhan_muadhin_id: adhan.muadhinId,
            }
          : {}),
      },
      { onConflict: "user_id" },
    );
    if (preferences.error) {
      if (preferences.error.code === "PGRST205" || preferences.error.code === "42P01") {
        return { error: null };
      }
      return { error: toBackendError(preferences.error) };
    }
    await client.from("prayer_locations").delete().eq("user_id", userId).eq("is_current", true);
    await client.from("prayer_locations").insert({
      user_id: userId,
      label: location.name,
      latitude: location.latitude,
      longitude: location.longitude,
      timezone: location.timezone,
      is_current: true,
      updated_at: new Date().toISOString(),
    });
    return { error: null };
  } catch (error) {
    return { error: toBackendError(error) };
  }
}
