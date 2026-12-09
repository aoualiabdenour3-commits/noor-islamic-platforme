import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useCallback,
  type ReactNode,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabaseConfigured, requireSupabase } from "../lib/supabase";

type AuthContextValue = {
  configured: boolean;
  loading: boolean;
  session: Session | null;
  user: User | null;
  isGuest: boolean;
  continueAsGuest: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);
const GUEST_SESSION_KEY = "noor.guest-session";

function hasGuestSession() {
  try {
    return sessionStorage.getItem(GUEST_SESSION_KEY) === "1";
  } catch {
    return false;
  }
}

function clearGuestSession() {
  try {
    sessionStorage.removeItem(GUEST_SESSION_KEY);
  } catch {
    // Guest mode remains an in-memory option when storage is unavailable.
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(supabaseConfigured);
  const [session, setSession] = useState<Session | null>(null);
  const [guestSession, setGuestSession] = useState(hasGuestSession);

  const continueAsGuest = useCallback(() => {
    try {
      sessionStorage.setItem(GUEST_SESSION_KEY, "1");
    } catch {
      // The current in-memory session can still browse as a guest.
    }
    setGuestSession(true);
  }, []);

  useEffect(() => {
    if (!supabaseConfigured) {
      setLoading(false);
      return;
    }
    const client = requireSupabase();
    let active = true;
    void client.auth.getSession().then(({ data, error }) => {
      if (active) {
        const nextSession = error ? null : data.session;
        setSession(nextSession);
        if (nextSession) {
          clearGuestSession();
          setGuestSession(false);
        }
        setLoading(false);
      }
    });
    const subscription = client.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      setSession(nextSession);
      if (nextSession || event === "SIGNED_OUT") {
        clearGuestSession();
        setGuestSession(false);
      }
    }).data.subscription;
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      configured: supabaseConfigured,
      loading,
      session,
      user: session?.user ?? null,
      isGuest: guestSession && !session?.user,
      continueAsGuest,
    }),
    [continueAsGuest, guestSession, loading, session],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
