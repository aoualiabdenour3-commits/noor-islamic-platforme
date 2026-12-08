import type { User } from "@supabase/supabase-js";
import { requireSupabase } from "../../lib/supabase";
import { toBackendError, type BackendError } from "./errors";

export type ProfileIdentity = {
  displayName: string;
  email: string;
  preferredLanguage: "ar" | "en";
};

export async function getProfileIdentity(user: User): Promise<ProfileIdentity> {
  const displayName =
    typeof user.user_metadata?.display_name === "string"
      ? user.user_metadata.display_name
      : "";
  const preferredLanguage =
    user.user_metadata?.preferred_language === "en" ? "en" : "ar";
  try {
    const client = requireSupabase();
    const profileResult = await client
      .from("profiles")
      .select("display_name, preferred_language")
      .eq("id", user.id)
      .maybeSingle();
    if (!profileResult.error && profileResult.data) {
      return {
        displayName:
          typeof profileResult.data.display_name === "string"
            ? profileResult.data.display_name
            : displayName,
        email: user.email ?? "",
        preferredLanguage:
          profileResult.data.preferred_language === "en" ? "en" : "ar",
      };
    }
  } catch {
    // Auth metadata remains a safe fallback until database tables are available.
  }
  return { displayName, email: user.email ?? "", preferredLanguage };
}

export async function updateDisplayName(
  displayName: string,
): Promise<{ data: User | null; error: BackendError | null }> {
  try {
    const result = await requireSupabase().auth.updateUser({
      data: { display_name: displayName.trim().slice(0, 30) },
    });
    if (result.error) return { data: null, error: toBackendError(result.error) };
    return { data: result.data.user, error: null };
  } catch (error) {
    return { data: null, error: toBackendError(error) };
  }
}

export type AccountPreferences = {
  preferredLanguage: "ar" | "en";
  darkMode: boolean;
  fontSize: number;
  showTranslation: boolean;
  translationLanguage: "en" | "fr";
  lineHeight: number;
  readerTheme: "light" | "sepia" | "dark";
  dailyWirdGoal: number;
  dailyWirdUnit: "verses" | "pages";
};

export async function getAccountPreferences(
  user: User,
): Promise<AccountPreferences | null> {
  try {
    const result = await requireSupabase()
      .from("user_preferences")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle();
    if (result.error || !result.data) return null;
    return {
      preferredLanguage:
        user.user_metadata?.preferred_language === "en" ? "en" : "ar",
      darkMode: Boolean(result.data.dark_mode),
      fontSize: Number(result.data.font_size ?? 30),
      showTranslation: result.data.show_translation !== false,
      translationLanguage:
        result.data.translation_language === "fr" ? "fr" : "en",
      lineHeight: Number(result.data.line_height ?? 2.2),
      readerTheme:
        result.data.reader_theme === "sepia" || result.data.reader_theme === "dark"
          ? result.data.reader_theme
          : "light",
      dailyWirdGoal: Number(result.data.daily_wird_goal ?? 10),
      dailyWirdUnit:
        result.data.daily_wird_unit === "pages" ? "pages" : "verses",
    };
  } catch {
    return null;
  }
}

export async function updateAccountPreferences(
  user: User,
  preferences: AccountPreferences,
): Promise<{ error: BackendError | null }> {
  try {
    const client = requireSupabase();
    const authResult = await client.auth.updateUser({
      data: { preferred_language: preferences.preferredLanguage },
    });
    if (authResult.error) return { error: toBackendError(authResult.error) };

    const profileResult = await client.from("profiles").upsert(
      {
        id: user.id,
        preferred_language: preferences.preferredLanguage,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" },
    );
    if (
      profileResult.error &&
      profileResult.error.code !== "PGRST205" &&
      profileResult.error.code !== "42P01"
    ) {
      return { error: toBackendError(profileResult.error) };
    }

    const preferencesResult = await client.from("user_preferences").upsert(
      {
        user_id: user.id,
        dark_mode: preferences.darkMode,
        font_size: preferences.fontSize,
        show_translation: preferences.showTranslation,
        translation_language: preferences.translationLanguage,
        line_height: preferences.lineHeight,
        reader_theme: preferences.readerTheme,
        daily_wird_goal: preferences.dailyWirdGoal,
        daily_wird_unit: preferences.dailyWirdUnit,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    );
    if (
      preferencesResult.error &&
      preferencesResult.error.code !== "PGRST205" &&
      preferencesResult.error.code !== "42P01"
    ) {
      return { error: toBackendError(preferencesResult.error) };
    }
    return { error: null };
  } catch (error) {
    return { error: toBackendError(error) };
  }
}
