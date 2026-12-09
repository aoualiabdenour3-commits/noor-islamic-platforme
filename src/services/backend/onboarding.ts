import { requireSupabase } from "../../lib/supabase";
import { parseOnboardingPreferences, type OnboardingPreferences } from "../onboarding";
import { toBackendError, type BackendError } from "./errors";

export async function fetchOnboardingPreferences(
  userId: string,
): Promise<{ data: OnboardingPreferences | null; error: BackendError | null }> {
  try {
    const result = await requireSupabase()
      .from("profiles")
      .select("account_settings")
      .eq("id", userId)
      .maybeSingle();
    if (result.error) return { data: null, error: toBackendError(result.error) };
    const settings = result.data?.account_settings;
    const raw =
      typeof settings === "object" && settings !== null
        ? (settings as Record<string, unknown>).onboarding
        : null;
    return { data: parseOnboardingPreferences(raw), error: null };
  } catch (error) {
    return { data: null, error: toBackendError(error) };
  }
}

export async function saveOnboardingPreferences(
  preferences: OnboardingPreferences,
): Promise<{ error: BackendError | null }> {
  const valid = parseOnboardingPreferences(preferences);
  if (!valid) {
    return {
      error: {
        code: "invalid_onboarding_preferences",
        message: "Onboarding preferences are invalid.",
      },
    };
  }
  try {
    const result = await requireSupabase().rpc("save_my_onboarding_config", {
      p_onboarding_config: valid,
    });
    if (result.error) return { error: toBackendError(result.error) };
    if (result.data !== true) {
      return {
        error: {
          code: "onboarding_save_failed",
          message: "Onboarding preferences were not saved.",
        },
      };
    }
    return { error: null };
  } catch (error) {
    return { error: toBackendError(error) };
  }
}
