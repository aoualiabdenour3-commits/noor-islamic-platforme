import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { fetchOnboardingPreferences } from "../services/backend";
import { useApp } from "../contexts/AppContext";
import { useLanguage } from "../i18n/LanguageContext";
import {
  applyOnboardingPreferencesLocally,
  isOnboardingCompleteLocally,
} from "../services/onboarding";
import HomePage from "../pages/HomePage";

export default function DashboardEntry() {
  const { user } = useAuth();
  const { setDisplayName } = useApp();
  const { setLanguage } = useLanguage();
  const [allowed, setAllowed] = useState<boolean | null>(() =>
    isOnboardingCompleteLocally() ? true : null,
  );

  useEffect(() => {
    let active = true;
    if (isOnboardingCompleteLocally()) {
      setAllowed(true);
      return () => {
        active = false;
      };
    }
    if (!user) {
      setAllowed(false);
      return () => {
        active = false;
      };
    }
    void fetchOnboardingPreferences(user.id).then(({ data }) => {
      if (!active) return;
      if (data?.completed) {
        applyOnboardingPreferencesLocally(data);
        setDisplayName(data.displayName);
        setLanguage(data.language);
        setAllowed(true);
      } else {
        setAllowed(false);
      }
    });
    return () => {
      active = false;
    };
  }, [setDisplayName, setLanguage, user]);

  if (allowed === null) {
    return (
      <div className="loading-panel">
        <div className="spinner" />
      </div>
    );
  }
  if (!allowed) return <Navigate to="/onboarding" replace />;
  return <HomePage />;
}
