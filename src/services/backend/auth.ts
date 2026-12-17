import type { AuthChangeEvent, Session, User } from "@supabase/supabase-js";
import { requireSupabase } from "../../lib/supabase";
import { toBackendError, type BackendError } from "./errors";
import { syncBookmark, syncReadingProgress } from "./sync";
import {
  parseAvatarConfiguration,
  saveAvatarConfiguration,
  updateAccountPreferences,
  type AccountPreferences,
} from "./profile";
import { readStorage } from "../storage";
import { readWird } from "../wird";
import type { VerseBookmark } from "../../types";
import { parseOnboardingPreferences } from "../onboarding";
import { saveOnboardingPreferences } from "./onboarding";

export type AuthResult<T> = { data: T; error: null } | { data: null; error: BackendError };

export function normalizeAuthEmail(email: string): string {
  return email.trim().toLowerCase();
}

async function transferGuestData(user: User) {
  const storedBookmarks = readStorage<VerseBookmark[]>("noor.bookmarks", []);
  const bookmarks = Array.isArray(storedBookmarks)
    ? storedBookmarks.filter((bookmark) => {
        if (typeof bookmark?.key !== "string" || !/^\d{1,3}:\d{1,3}$/.test(bookmark.key)) {
          return false;
        }
        const [surahId, verse] = bookmark.key.split(":").map(Number);
        return surahId >= 1 && surahId <= 114 && verse >= 1 && verse <= 286;
      })
    : [];
  const savedProgress = readStorage<Partial<{ surahId: number; verse: number }>>("noor.progress", {
    surahId: 1,
    verse: 1,
  });
  const progress = {
    surahId: savedProgress && typeof savedProgress.surahId === "number" ? savedProgress.surahId : 1,
    verse: savedProgress && typeof savedProgress.verse === "number" ? savedProgress.verse : 1,
  };
  const preferredLanguage = readStorage<"ar" | "en">(
    "noor.language",
    user.user_metadata?.preferred_language === "en" ? "en" : "ar",
  );
  const savedFontSize = readStorage<number>("noor.fontSize", 30);
  const savedLineHeight = readStorage<number>("noor.lineHeight", 2.2);
  const savedReaderTheme = readStorage<string>("noor.readerTheme", "light");
  const avatar = parseAvatarConfiguration(readStorage<unknown>("noor.avatar", null));
  const onboarding = parseOnboardingPreferences(readStorage<unknown>("noor.onboarding", null));
  const wird = readWird();
  const preferences: AccountPreferences = {
    preferredLanguage: preferredLanguage === "en" ? "en" : "ar",
    darkMode: readStorage<boolean>("noor.darkMode", false),
    fontSize:
      Number.isFinite(savedFontSize) && savedFontSize >= 20 && savedFontSize <= 44
        ? savedFontSize
        : 30,
    showTranslation: readStorage<boolean>("noor.showTranslation", true),
    translationLanguage:
      readStorage<"en" | "fr">("noor.translationLanguage", "en") === "fr" ? "fr" : "en",
    lineHeight:
      Number.isFinite(savedLineHeight) && savedLineHeight >= 1.5 && savedLineHeight <= 3
        ? savedLineHeight
        : 2.2,
    readerTheme:
      savedReaderTheme === "sepia" || savedReaderTheme === "dark" ? savedReaderTheme : "light",
    dailyWirdGoal: wird.goal,
    dailyWirdUnit: wird.unit,
  };

  const results = await Promise.all([
    ...bookmarks.map((bookmark) => syncBookmark(user.id, bookmark, true)),
    ...(avatar ? [saveAvatarConfiguration(avatar)] : []),
    ...(onboarding?.completed ? [saveOnboardingPreferences(onboarding)] : []),
    ...(Number.isInteger(progress.surahId) &&
    progress.surahId >= 1 &&
    progress.surahId <= 114 &&
    Number.isInteger(progress.verse) &&
    progress.verse >= 1 &&
    !(progress.surahId === 1 && progress.verse === 1)
      ? [syncReadingProgress(user.id, progress.surahId, progress.verse)]
      : []),
    updateAccountPreferences(user, preferences),
  ]);
  const failures = results.filter((result) => result.error);
  if (failures.length > 0) {
    console.warn(`Could not sync ${failures.length} pieces of guest data to the new account.`);
  }
}

function hasGuestSession() {
  try {
    return sessionStorage.getItem("noor.guest-session") === "1";
  } catch {
    return false;
  }
}

export async function getCurrentSession(): Promise<AuthResult<Session | null>> {
  try {
    const result = await requireSupabase().auth.getSession();
    if (result.error) return { data: null, error: toBackendError(result.error) };
    return { data: result.data.session, error: null };
  } catch (error) {
    return { data: null, error: toBackendError(error) };
  }
}

export function onAuthStateChange(
  callback: (event: AuthChangeEvent, session: Session | null) => void,
): { unsubscribe: () => void } {
  const client = requireSupabase();
  return client.auth.onAuthStateChange(callback).data.subscription;
}

export async function signInWithPassword(
  email: string,
  password: string,
): Promise<AuthResult<Session | null>> {
  try {
    const startingAsGuest = hasGuestSession();
    const result = await requireSupabase().auth.signInWithPassword({ email: normalizeAuthEmail(email), password });
    if (result.error) return { data: null, error: toBackendError(result.error) };
    if (startingAsGuest && result.data.user) {
      void transferGuestData(result.data.user).catch((error: unknown) => {
        console.error("Could not transfer guest data to the account.", error);
      });
    }
    return { data: result.data.session, error: null };
  } catch (error) {
    return { data: null, error: toBackendError(error) };
  }
}

export async function signUpWithPassword(
  email: string,
  password: string,
  displayName?: string,
  preferredLanguage: "ar" | "en" = "ar",
): Promise<AuthResult<{ user: User | null; session: Session | null }>> {
  try {
    const startingAsGuest = hasGuestSession();
    const client = requireSupabase();
    const result = await client.auth.signUp({
      email: normalizeAuthEmail(email),
      password,
      options: {
        data: {
          ...(displayName ? { display_name: displayName.trim().slice(0, 30) } : {}),
          preferred_language: preferredLanguage,
        },
      },
    });
    if (result.error) return { data: null, error: toBackendError(result.error) };
    if (startingAsGuest && result.data.session && result.data.user) {
      void transferGuestData(result.data.user).catch((error: unknown) => {
        console.error("Could not transfer guest data to the new account.", error);
      });
    }
    if (result.data.session) {
      try {
        void client.functions
          .invoke("welcome-email", {
            body: {},
            headers: { Authorization: `Bearer ${result.data.session.access_token}` },
          })
          .then(({ error }) => {
            if (error) console.error("Welcome email request failed", error.message);
          })
          .catch((error: unknown) => {
            console.error("Welcome email request failed", error);
          });
      } catch (error) {
        console.error("Welcome email request failed", error);
      }
    }
    return { data: result.data, error: null };
  } catch (error) {
    return { data: null, error: toBackendError(error) };
  }
}

export async function requestPasswordReset(email: string): Promise<AuthResult<null>> {
  try {
    const result = await requireSupabase().auth.resetPasswordForEmail(normalizeAuthEmail(email), {
      redirectTo: `${window.location.origin}/auth/callback?mode=recovery`,
    });
    if (result.error) return { data: null, error: toBackendError(result.error) };
    return { data: null, error: null };
  } catch (error) {
    return { data: null, error: toBackendError(error) };
  }
}

export async function verifyPasswordRecoveryOtp(email: string, token: string): Promise<AuthResult<User | null>> {
  try {
    const result = await requireSupabase().auth.verifyOtp({ email, token, type: "recovery" });
    if (result.error) return { data: null, error: toBackendError(result.error) };
    return { data: result.data.user, error: null };
  } catch (error) {
    return { data: null, error: toBackendError(error) };
  }
}

export async function updatePassword(password: string): Promise<AuthResult<User | null>> {
  try {
    const result = await requireSupabase().auth.updateUser({ password });
    if (result.error) return { data: null, error: toBackendError(result.error) };
    return { data: result.data.user, error: null };
  } catch (error) {
    return { data: null, error: toBackendError(error) };
  }
}

export async function signOut(): Promise<AuthResult<null>> {
  try {
    const result = await requireSupabase().auth.signOut();
    if (result.error) return { data: null, error: toBackendError(result.error) };
    return { data: null, error: null };
  } catch (error) {
    return { data: null, error: toBackendError(error) };
  }
}

export async function deleteAuthenticatedAccount(): Promise<AuthResult<null>> {
  try {
    const result = await requireSupabase().functions.invoke("delete-account", {
      body: {},
    });
    if (result.error) return { data: null, error: toBackendError(result.error) };
    if (typeof result.data?.deleted !== "boolean" || !result.data.deleted) {
      return {
        data: null,
        error: { code: "delete_failed", message: "The account could not be deleted." },
      };
    }
    await requireSupabase().auth.signOut();
    return { data: null, error: null };
  } catch (error) {
    return { data: null, error: toBackendError(error) };
  }
}
