import type { AuthChangeEvent, Session, User } from "@supabase/supabase-js";
import { requireSupabase } from "../../lib/supabase";
import { toBackendError, type BackendError } from "./errors";

export type AuthResult<T> = { data: T; error: null } | { data: null; error: BackendError };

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
    const result = await requireSupabase().auth.signInWithPassword({ email, password });
    if (result.error) return { data: null, error: toBackendError(result.error) };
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
    const client = requireSupabase();
    const result = await client.auth.signUp({
      email,
      password,
      options: {
        data: {
          ...(displayName ? { display_name: displayName.trim().slice(0, 30) } : {}),
          preferred_language: preferredLanguage,
        },
      },
    });
    if (result.error) return { data: null, error: toBackendError(result.error) };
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
    const result = await requireSupabase().auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback?mode=recovery`,
    });
    if (result.error) return { data: null, error: toBackendError(result.error) };
    return { data: null, error: null };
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
