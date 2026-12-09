import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  BellRing,
  BookText,
  Check,
  GraduationCap,
  Heart,
  History,
  Landmark,
  MoonStar,
  ScrollText,
  Sparkles,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import type { Reciter } from "../types";
import { useAuth } from "../contexts/AuthContext";
import { useApp } from "../contexts/AppContext";
import NoorIdentityAvatar from "../components/NoorIdentityAvatar";
import { useLanguage } from "../i18n/LanguageContext";
import type { TranslationKey } from "../i18n";
import { fetchOnboardingPreferences, saveOnboardingPreferences } from "../services/backend";
import { createAvatarConfiguration } from "../services/backend/profile";
import {
  ONBOARDING_AVATAR_IDS,
  applyOnboardingPreferencesLocally,
  parseOnboardingPreferences,
  readOnboardingPreferences,
  saveLocalOnboarding,
  type OnboardingAvatarId,
  type OnboardingPreferences,
} from "../services/onboarding";
import { fetchReciters } from "../services/quran";
import { readStorage, writeStorage } from "../services/storage";

const INTERESTS = [
  { id: "quran", key: "onboardingInterestQuran", Icon: BookOpen },
  { id: "adhkar", key: "onboardingInterestAdhkar", Icon: Sparkles },
  { id: "stories", key: "onboardingInterestStories", Icon: ScrollText },
  { id: "learn", key: "onboardingInterestLearn", Icon: GraduationCap },
  { id: "prayer", key: "onboardingInterestPrayer", Icon: Heart },
  { id: "hadith", key: "onboardingInterestHadith", Icon: BookText },
  { id: "history", key: "onboardingInterestHistory", Icon: History },
] as const;

const TOPICS = [
  { id: "tafsir", key: "onboardingTopicTafsir", Icon: BookOpen },
  { id: "seerah", key: "onboardingTopicSeerah", Icon: ScrollText },
  { id: "fiqh", key: "onboardingTopicFiqh", Icon: Landmark },
  { id: "arabic", key: "onboardingTopicArabic", Icon: BookText },
  { id: "hadith", key: "onboardingTopicHadith", Icon: Heart },
  { id: "history", key: "onboardingTopicHistory", Icon: History },
] as const;

const AVATAR_LABELS: Record<OnboardingAvatarId, TranslationKey> = {
  "person-brother-0": "profileAvatarBrother",
  "person-brother-3": "profileAvatarBrother",
  "person-brother-7": "profileAvatarBrother",
  "person-sister-0": "profileAvatarSister",
  "person-sister-3": "profileAvatarSister",
  "person-sister-7": "profileAvatarSister",
  "pattern-geometric": "onboardingAvatarPattern",
  "pattern-star": "onboardingAvatarStar",
  "pattern-arch": "onboardingAvatarArch",
  "pattern-rosette": "onboardingAvatarRosette",
  "symbol-crescent": "onboardingAvatarCrescent",
  "symbol-lantern": "onboardingAvatarLantern",
  "initial-emerald": "onboardingAvatarInitial",
  "initial-gold": "onboardingAvatarInitialGold",
};

function getAvatarConfiguration(avatarId: OnboardingAvatarId) {
  const person = avatarId.match(/^person-(brother|sister)-(\d+)$/);
  return person
    ? createAvatarConfiguration(person[1] as "brother" | "sister", Number(person[2]))
    : createAvatarConfiguration("brother", 0);
}

function isAgeGroup(value: string): value is NonNullable<OnboardingPreferences["ageGroup"]> {
  return ["under-13", "13-17", "18-24", "25-34", "35-54", "55-plus"].includes(value);
}

export default function OnboardingPage() {
  const { user, continueAsGuest } = useAuth();
  const { displayName: currentDisplayName, setDisplayName } = useApp();
  const { language, setLanguage, t } = useLanguage();
  const navigate = useNavigate();
  const [preferences, setPreferences] = useState(() => readOnboardingPreferences(language));
  const [step, setStep] = useState(() => {
    const saved = readStorage<number>("noor.onboarding.step", 0);
    return preferences.completed ? 0 : Math.max(0, Math.min(5, saved));
  });
  const [reciters, setReciters] = useState<Reciter[]>([]);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [notice, setNotice] = useState("");

  const orderedAvatars = useMemo(() => ONBOARDING_AVATAR_IDS, []);

  useEffect(() => {
    let active = true;
    fetchReciters()
      .then((items) => {
        if (active) setReciters(items);
      })
      .catch(() => {
        if (active) setReciters([]);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    saveLocalOnboarding(preferences);
  }, [preferences]);

  useEffect(() => {
    writeStorage("noor.onboarding.step", step);
  }, [step]);

  useEffect(() => {
    const accountName =
      typeof user?.user_metadata?.display_name === "string"
        ? user.user_metadata.display_name
        : currentDisplayName;
    if (!preferences.displayName && accountName) {
      setPreferences((current) => ({ ...current, displayName: accountName.slice(0, 30) }));
    }
  }, [currentDisplayName, preferences.displayName, user]);

  useEffect(() => {
    let active = true;
    if (!user || parseOnboardingPreferences(readStorage("noor.onboarding", null))) {
      return () => {
        active = false;
      };
    }
    void fetchOnboardingPreferences(user.id).then(({ data }) => {
      if (!active || !data) return;
      setPreferences(data);
      setLanguage(data.language);
    });
    return () => {
      active = false;
    };
  }, [setLanguage, user]);

  function updatePreferences(update: Partial<OnboardingPreferences>) {
    setPreferences((current) => ({ ...current, ...update }));
    setSaveError(false);
  }

  function toggleSelection(field: "interests" | "learningTopics", id: string) {
    const current = preferences[field];
    updatePreferences({
      [field]: current.includes(id) ? current.filter((value) => value !== id) : [...current, id],
    });
  }

  async function saveDraft(next: OnboardingPreferences) {
    saveLocalOnboarding(next);
    if (user) {
      const { error } = await saveOnboardingPreferences(next);
      if (error) setSaveError(true);
    }
  }

  async function complete() {
    if (saving) return;
    setSaving(true);
    const finalPreferences = {
      ...preferences,
      completed: true,
      displayName: preferences.displayName.trim().slice(0, 30),
    };
    applyOnboardingPreferencesLocally(finalPreferences);
    writeStorage("noor.onboarding.step", 0);
    setPreferences(finalPreferences);
    setDisplayName(finalPreferences.displayName);
    setLanguage(finalPreferences.language);
    if (!user) continueAsGuest();
    if (user) {
      const { error } = await saveOnboardingPreferences(finalPreferences);
      if (error) setSaveError(true);
    }
    setSaving(false);
    navigate("/dashboard", { replace: true });
  }

  async function skipOnboarding() {
    await complete();
  }

  async function continueStep() {
    setNotice("");
    const next = Math.min(5, step + 1);
    setStep(next);
    await saveDraft(preferences);
  }

  async function toggleReminder(
    key: keyof OnboardingPreferences["notifications"],
    enabled: boolean,
  ) {
    if (enabled) {
      if (!("Notification" in window)) {
        setNotice(t("onboardingNotificationUnavailable"));
        return;
      }
      let permission: NotificationPermission;
      try {
        permission = await Notification.requestPermission();
      } catch {
        setNotice(t("onboardingNotificationDenied"));
        return;
      }
      if (permission !== "granted") {
        setNotice(t("onboardingNotificationDenied"));
        return;
      }
    }
    setNotice("");
    updatePreferences({
      notifications: { ...preferences.notifications, [key]: enabled },
    });
  }

  function chooseAvatar(avatarId: OnboardingAvatarId) {
    updatePreferences({ avatarId, avatar: getAvatarConfiguration(avatarId) });
  }

  const name = preferences.displayName.trim();
  const Arrow = language === "ar" ? ArrowLeft : ArrowRight;
  const BackArrow = language === "ar" ? ArrowRight : ArrowLeft;
  const stepTitles = [
    t("onboardingTitle"),
    t("onboardingProfileTitle"),
    t("onboardingInterestsTitle"),
    t("onboardingPersonalizeTitle"),
    t("onboardingRemindersTitle"),
    t("onboardingCompleteTitle"),
  ];

  return (
    <div className="page onboarding-page">
      <header className="onboarding-header">
        <Link to="/dashboard" className="onboarding-brand" aria-label="NOOR">
          <img src="/noor-logo.png" width="48" height="48" alt="" />
          <span>NOOR</span>
        </Link>
        {step > 0 && step < 5 && (
          <button type="button" className="onboarding-skip" onClick={() => void skipOnboarding()}>
            {t("onboardingSkip")}
          </button>
        )}
      </header>

      <section className="onboarding-card" aria-labelledby="onboarding-heading">
        {step > 0 && (
          <div className="onboarding-progress-wrap">
            <div className="onboarding-progress-copy">
              <span>{stepTitles[step]}</span>
              <span>
                {t("onboardingStepOf").replace("{step}", String(step)).replace("{total}", "4")}
              </span>
            </div>
            <div
              className="onboarding-progress-track"
              role="progressbar"
              aria-label={t("onboardingStepOf")
                .replace("{step}", String(Math.min(step, 4)))
                .replace("{total}", "4")}
              aria-valuemin={1}
              aria-valuemax={4}
              aria-valuenow={Math.min(step, 4)}
            >
              <span style={{ width: `${(Math.min(step, 4) / 4) * 100}%` }} />
            </div>
          </div>
        )}

        {step === 0 && (
          <div className="onboarding-welcome">
            <img src="/noor-logo.png" width="76" height="76" alt="NOOR" />
            <span className="eyebrow">{t("onboardingTitle")}</span>
            <h1 id="onboarding-heading">{t("onboardingWelcome")}</h1>
            <p>{t("onboardingDescription")}</p>
            <div className="onboarding-actions onboarding-actions--center">
              <button
                type="button"
                className="button button--green"
                onClick={() => {
                  setStep(1);
                  setLanguage(preferences.language);
                }}
              >
                {t("onboardingGetStarted")} <Arrow size={17} />
              </button>
              <button
                type="button"
                className="onboarding-text-button"
                onClick={() => void skipOnboarding()}
              >
                {t("onboardingSkip")}
              </button>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="onboarding-step-content">
            <div className="onboarding-step-heading">
              <span className="eyebrow">{t("onboardingProfileTitle")}</span>
              <h1 id="onboarding-heading">{t("onboardingProfileTitle")}</h1>
              <p>{t("onboardingProfileDescription")}</p>
            </div>
            <label className="onboarding-name-field">
              <span>{t("onboardingNameLabel")}</span>
              <input
                autoComplete="given-name"
                maxLength={30}
                value={preferences.displayName}
                onChange={(event) => updatePreferences({ displayName: event.target.value })}
              />
            </label>
            <fieldset className="onboarding-avatar-field">
              <legend>{t("onboardingAvatarLabel")}</legend>
              <div className="onboarding-avatar-grid">
                {orderedAvatars.map((avatarId) => (
                  <button
                    key={avatarId}
                    type="button"
                    className={`onboarding-avatar-option${preferences.avatarId === avatarId ? " selected" : ""}`}
                    aria-pressed={preferences.avatarId === avatarId}
                    aria-label={t(AVATAR_LABELS[avatarId])}
                    onClick={() => chooseAvatar(avatarId)}
                  >
                    <NoorIdentityAvatar
                      avatarId={avatarId}
                      name={preferences.displayName}
                      label={t(AVATAR_LABELS[avatarId])}
                      configuration={getAvatarConfiguration(avatarId)}
                    />
                    <span>{t(AVATAR_LABELS[avatarId])}</span>
                    {preferences.avatarId === avatarId && <Check size={15} aria-hidden="true" />}
                  </button>
                ))}
              </div>
              <span className="onboarding-selected-note">
                {t("onboardingAvatarSelected")}: {t(AVATAR_LABELS[preferences.avatarId])}
              </span>
            </fieldset>
          </div>
        )}

        {step === 2 && (
          <div className="onboarding-step-content">
            <div className="onboarding-step-heading">
              <span className="eyebrow">{t("onboardingInterestsTitle")}</span>
              <h1 id="onboarding-heading">{t("onboardingInterestsTitle")}</h1>
              <p>{t("onboardingInterestsDescription")}</p>
            </div>
            <div className="onboarding-choice-grid">
              {INTERESTS.map(({ id, key, Icon }) => {
                const selected = preferences.interests.includes(id);
                return (
                  <button
                    key={id}
                    type="button"
                    className={`onboarding-choice-card${selected ? " selected" : ""}`}
                    aria-pressed={selected}
                    onClick={() => toggleSelection("interests", id)}
                  >
                    <span className="onboarding-choice-icon">
                      <Icon size={20} />
                    </span>
                    <span>{t(key)}</span>
                    {selected && <Check size={16} aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
            <div className="onboarding-topics">
              <h2>{t("onboardingTopics")}</h2>
              <div className="onboarding-topic-list">
                {TOPICS.map(({ id, key, Icon }) => {
                  const selected = preferences.learningTopics.includes(id);
                  return (
                    <button
                      key={id}
                      type="button"
                      className={`onboarding-topic-chip${selected ? " selected" : ""}`}
                      aria-pressed={selected}
                      onClick={() => toggleSelection("learningTopics", id)}
                    >
                      <Icon size={16} />
                      {t(key)}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="onboarding-step-content">
            <div className="onboarding-step-heading">
              <span className="eyebrow">{t("onboardingPersonalizeTitle")}</span>
              <h1 id="onboarding-heading">{t("onboardingPersonalizeTitle")}</h1>
              <p>{t("onboardingPersonalizeDescription")}</p>
            </div>
            <div className="onboarding-preference-grid">
              <label>
                <span>{t("onboardingLanguageLabel")}</span>
                <select
                  value={preferences.language}
                  onChange={(event) => {
                    const value = event.target.value === "en" ? "en" : "ar";
                    updatePreferences({ language: value });
                    setLanguage(value);
                  }}
                >
                  <option value="ar">العربية</option>
                  <option value="en">English</option>
                </select>
              </label>
              <label>
                <span>{t("onboardingReciterLabel")}</span>
                <select
                  value={preferences.reciterId ?? ""}
                  onChange={(event) =>
                    updatePreferences({
                      reciterId: event.target.value ? Number(event.target.value) : null,
                    })
                  }
                >
                  <option value="">{t("onboardingNoReciter")}</option>
                  {reciters.map((reciter) => (
                    <option key={reciter.id} value={reciter.id}>
                      {reciter.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>{t("onboardingAgeLabel")}</span>
                <select
                  value={preferences.ageGroup ?? ""}
                  onChange={(event) => {
                    const value = event.target.value;
                    updatePreferences({ ageGroup: isAgeGroup(value) ? value : null });
                  }}
                >
                  <option value="">{t("onboardingNoAge")}</option>
                  <option value="under-13">{t("onboardingAgeUnder13")}</option>
                  <option value="13-17">{t("onboardingAge13to17")}</option>
                  <option value="18-24">{t("onboardingAge18to24")}</option>
                  <option value="25-34">{t("onboardingAge25to34")}</option>
                  <option value="35-54">{t("onboardingAge35to54")}</option>
                  <option value="55-plus">{t("onboardingAge55plus")}</option>
                </select>
              </label>
              <label>
                <span>{t("onboardingQuranGoal")}</span>
                <select
                  value={preferences.dailyQuranGoal}
                  onChange={(event) =>
                    updatePreferences({ dailyQuranGoal: Number(event.target.value) })
                  }
                >
                  {[5, 10, 15, 20, 30, 50].map((goal) => (
                    <option key={goal} value={goal}>
                      {goal} {t("onboardingVerses")}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="onboarding-step-content">
            <div className="onboarding-step-heading">
              <span className="eyebrow">{t("onboardingRemindersTitle")}</span>
              <h1 id="onboarding-heading">{t("onboardingRemindersTitle")}</h1>
              <p>{t("onboardingRemindersDescription")}</p>
            </div>
            <div className="onboarding-reminder-list">
              {(
                [
                  ["prayer", "onboardingPrayerReminder", MoonStar],
                  ["quran", "onboardingQuranReminder", BookOpen],
                  ["adhkar", "onboardingAdhkarReminder", Sparkles],
                  ["verse", "onboardingVerseReminder", BellRing],
                ] as const
              ).map(([key, labelKey, Icon]) => (
                <label key={key} className="onboarding-reminder-row">
                  <span className="onboarding-choice-icon">
                    <Icon size={20} />
                  </span>
                  <span>{t(labelKey)}</span>
                  <input
                    type="checkbox"
                    checked={preferences.notifications[key]}
                    onChange={(event) => void toggleReminder(key, event.target.checked)}
                  />
                </label>
              ))}
            </div>
            <p className="onboarding-reminder-note">{t("onboardingReminderLimit")}</p>
            {notice && (
              <p className="auth-message auth-error" role="status">
                {notice}
              </p>
            )}
          </div>
        )}

        {step === 5 && (
          <div className="onboarding-complete">
            <NoorIdentityAvatar
              avatarId={preferences.avatarId}
              name={name}
              label={t(AVATAR_LABELS[preferences.avatarId])}
              configuration={preferences.avatar}
            />
            <span className="eyebrow">{t("onboardingCompleteTitle")}</span>
            <h1 id="onboarding-heading">
              {name
                ? t("onboardingCompleteMessage")
                    .replace("{comma}", language === "ar" ? "،" : "")
                    .replace("{name}", name)
                : t("onboardingCompleteGeneric")}
            </h1>
            <p>{t("onboardingSkipConfirmation")}</p>
          </div>
        )}

        {saveError && (
          <p className="auth-message auth-error onboarding-save-error" role="status">
            {t("onboardingSaveError")}
          </p>
        )}

        {step > 0 && (
          <footer className="onboarding-actions">
            <button
              type="button"
              className="button button--outline"
              onClick={() => setStep(Math.max(0, step - 1))}
              disabled={saving}
            >
              <BackArrow size={16} /> {t("onboardingBack")}
            </button>
            {step < 5 ? (
              <button
                type="button"
                className="button button--green"
                onClick={() => void continueStep()}
                disabled={saving}
              >
                {t("onboardingContinue")} <Arrow size={16} />
              </button>
            ) : (
              <button
                type="button"
                className="button button--green"
                onClick={() => void complete()}
                disabled={saving}
              >
                {saving ? t("profileAvatarSaving") : t("onboardingFinish")} <Check size={17} />
              </button>
            )}
          </footer>
        )}
      </section>
    </div>
  );
}
