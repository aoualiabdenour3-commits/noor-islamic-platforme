import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, BookOpen, Check, ChevronRight, Moon, Pencil, Sun, Target, Trophy } from "lucide-react";
import { prayers } from "../data/content";
import { getTodayPrayerMarks, useApp } from "../contexts/AppContext";
import { fetchReciters } from "../services/quran";
import type { Reciter } from "../types";
import { useLanguage } from "../i18n/LanguageContext";
import { Link } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import ActivityHeatmap from "./ActivityHeatmap";
import NoorAvatarPicker from "../components/NoorAvatarPicker";
import NoorIdentityAvatar from "../components/NoorIdentityAvatar";
import HelpfulPulse from "../components/HelpfulPulse";
import { readStorage, writeStorage } from "../services/storage";
import {
  DEFAULT_AVATAR_CONFIGURATION,
  fetchAvatarConfiguration,
  parseAvatarConfiguration,
  saveAvatarConfiguration,
  type AvatarConfiguration,
} from "../services/backend/profile";
import { fetchOnboardingPreferences, saveOnboardingPreferences } from "../services/backend";
import { countWirdProgress, getWirdStreak, readWird, type WirdState } from "../services/wird";
import {
  parseOnboardingPreferences,
  readOnboardingPreferences,
  saveLocalOnboarding,
  type OnboardingAvatarId,
  type OnboardingPreferences,
} from "../services/onboarding";

const LOCAL_AVATAR_KEY = "noor.avatar";

export default function ProfilePage() {
  const { language, t } = useLanguage();
  const { user, isGuest } = useAuth();
  const userId = user?.id;
  const {
    displayName,
    setDisplayName,
    darkMode,
    bookmarks,
    chapters,
    progress,
    prayerMarks,
    favorites,
  } = useApp();
  const [reciters, setReciters] = useState<Reciter[]>([]);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearError, setClearError] = useState(false);
  const [bookmarkFilter, setBookmarkFilter] = useState("all");
  const [avatar, setAvatar] = useState<AvatarConfiguration>(DEFAULT_AVATAR_CONFIGURATION);
  const [avatarId, setAvatarId] = useState<OnboardingAvatarId>(
    () => readOnboardingPreferences(language).avatarId,
  );
  const [onboardingPreferences, setOnboardingPreferences] = useState<OnboardingPreferences | null>(
    () => parseOnboardingPreferences(readStorage<unknown>("noor.onboarding", null)),
  );
  const [draftAvatar, setDraftAvatar] = useState<AvatarConfiguration>(DEFAULT_AVATAR_CONFIGURATION);
  const [avatarLoading, setAvatarLoading] = useState(Boolean(user));
  const [avatarLoadFailed, setAvatarLoadFailed] = useState(false);
  const [avatarEditorOpen, setAvatarEditorOpen] = useState(false);
  const [avatarSaving, setAvatarSaving] = useState(false);
  const [avatarMessage, setAvatarMessage] = useState("");
  const [avatarSaveFailed, setAvatarSaveFailed] = useState(false);
  const [wird, setWird] = useState<WirdState>(() => readWird());
  const avatarDialogRef = useRef<HTMLDialogElement>(null);
  const progressChapter = chapters.find((chapter) => chapter.id === progress.surahId);
  const todayPrayers = getTodayPrayerMarks(prayerMarks);
  const favoriteNames = useMemo(
    () => reciters.filter((item) => favorites.includes(item.id)),
    [favorites, reciters],
  );
  const wirdProgress = countWirdProgress(wird);
  const wirdStreak = getWirdStreak(wird);

  useEffect(() => {
    const refreshWird = () => setWird(readWird());
    window.addEventListener("storage", refreshWird);
    window.addEventListener("noor:wird-updated", refreshWird);
    return () => {
      window.removeEventListener("storage", refreshWird);
      window.removeEventListener("noor:wird-updated", refreshWird);
    };
  }, []);

  const clearMyData = () => {
    try {
      for (const key of Object.keys(localStorage)) {
        if (key.startsWith("noor.")) localStorage.removeItem(key);
      }
      sessionStorage.setItem("noor.clear-data-on-reload", "1");
    } catch {
      // The browser may block storage access; do not imply that deletion succeeded.
      setClearError(true);
      return;
    }
    window.location.reload();
  };

  useEffect(() => {
    fetchReciters()
      .then(setReciters)
      .catch(() => setReciters([]));
  }, []);

  useEffect(() => {
    let active = true;
    setAvatarLoadFailed(false);
    setAvatarMessage("");
    if (!userId) {
      const saved = parseAvatarConfiguration(readStorage<unknown>(LOCAL_AVATAR_KEY, null));
      setAvatar(saved ?? DEFAULT_AVATAR_CONFIGURATION);
      const savedOnboarding = parseOnboardingPreferences(
        readStorage<unknown>("noor.onboarding", null),
      );
      setOnboardingPreferences(savedOnboarding);
      setAvatarId(
        savedOnboarding?.avatarId ??
          (`person-${(saved ?? DEFAULT_AVATAR_CONFIGURATION).category}-${(saved ?? DEFAULT_AVATAR_CONFIGURATION).variant}` as OnboardingAvatarId),
      );
      setAvatarLoading(false);
      return () => {
        active = false;
      };
    }

    setAvatarLoading(true);
    void Promise.all([fetchAvatarConfiguration(userId), fetchOnboardingPreferences(userId)]).then(
      ([result, onboardingResult]) => {
        if (!active) return;
        setAvatar(result.data);
        if (onboardingResult.data) {
          setOnboardingPreferences(onboardingResult.data);
          setAvatarId(onboardingResult.data.avatarId);
          saveLocalOnboarding(onboardingResult.data);
        } else {
          const fallbackId =
            `person-${result.data.category}-${result.data.variant}` as OnboardingAvatarId;
          setAvatarId(fallbackId);
        }
        setAvatarLoadFailed(Boolean(result.error));
        setAvatarLoading(false);
      },
    );
    return () => {
      active = false;
    };
  }, [language, userId]);

  useEffect(() => {
    const dialog = avatarDialogRef.current;
    if (!dialog) return;
    if (avatarEditorOpen && !dialog.open) dialog.showModal();
    else if (!avatarEditorOpen && dialog.open) dialog.close();
  }, [avatarEditorOpen]);

  const openAvatarEditor = () => {
    setDraftAvatar(avatar);
    setAvatarMessage("");
    setAvatarEditorOpen(true);
  };

  const closeAvatarEditor = useCallback(() => {
    if (!avatarSaving) setAvatarEditorOpen(false);
  }, [avatarSaving]);

  const saveAvatar = async () => {
    if (avatarSaving) return;
    setAvatarSaving(true);
    setAvatarMessage("");
    setAvatarSaveFailed(false);
    if (user) {
      const result = await saveAvatarConfiguration(draftAvatar);
      if (result.error) {
        setAvatarMessage(t("profileAvatarSaveError"));
        setAvatarSaveFailed(true);
        setAvatarSaving(false);
        return;
      }
    } else {
      try {
        localStorage.setItem(LOCAL_AVATAR_KEY, JSON.stringify(draftAvatar));
      } catch {
        setAvatarMessage(t("profileAvatarSaveError"));
        setAvatarSaveFailed(true);
        setAvatarSaving(false);
        return;
      }
    }
    const nextAvatarId =
      `person-${draftAvatar.category}-${draftAvatar.variant}` as OnboardingAvatarId;
    setAvatarId(nextAvatarId);
    const nextPreferences = {
      ...(onboardingPreferences ?? readOnboardingPreferences(language)),
      avatarId: nextAvatarId,
      avatar: draftAvatar,
    };
    saveLocalOnboarding(nextPreferences);
    writeStorage("noor.avatar", draftAvatar);
    let preferenceSyncFailed = false;
    if (user && onboardingPreferences?.completed) {
      const result = await saveOnboardingPreferences(nextPreferences);
      if (result.error) {
        preferenceSyncFailed = true;
        setAvatarMessage(t("onboardingSaveError"));
        setAvatarSaveFailed(true);
      }
    }
    setOnboardingPreferences(nextPreferences);
    setAvatar(draftAvatar);
    if (!preferenceSyncFailed) setAvatarMessage(t("profileAvatarSaved"));
    setAvatarSaving(false);
    setAvatarEditorOpen(false);
  };

  return (
    <div className="page profile-page">
      <section className="page-heading">
        <div>
          <span className="eyebrow">{t("profileEyebrow")}</span>
          <h1>{t("profileHeading")}</h1>
          <p>{t("profileIntro")}</p>
        </div>
        <Link className="profile-customize-link" to="/onboarding">
          <Pencil size={15} />
          {t("onboardingProfileSettings")}
        </Link>
      </section>
      <section className="profile-card">
        <div className="profile-avatar">
          <NoorIdentityAvatar
            avatarId={avatarId}
            name={displayName || t("profileFriend")}
            label={`${t("profileAvatarCurrent")}: ${avatar.category === "brother" ? t("profileAvatarBrother") : t("profileAvatarSister")}`}
            configuration={avatar}
            className="profile-avatar-portrait"
          />
        </div>
        <div className="profile-user">
          <span className="eyebrow">نور</span>
          <h2>{displayName || t("profileFriend")}</h2>
          <p>{user ? t("profileRegisteredStatus") : t("profileGuestStatus")}</p>
          <button
            type="button"
            className="profile-avatar-edit"
            onClick={openAvatarEditor}
            disabled={avatarLoading}
          >
            <Pencil size={14} />
            {t("profileAvatarEdit")}
          </button>
          {avatarLoadFailed && user && (
            <p className="profile-avatar-message profile-avatar-message--error" role="alert">
              {t("profileAvatarLoadError")}
            </p>
          )}
          {avatarMessage && (
            <p
              className={`profile-avatar-message${avatarSaveFailed ? " profile-avatar-message--error" : ""}`}
              role={avatarSaveFailed ? "alert" : "status"}
            >
              {avatarMessage}
            </p>
          )}
        </div>
        <label className="name-field">
          <span>{t("profileNameLabel")}</span>
          <input
            value={displayName}
            maxLength={30}
            onChange={(event) => setDisplayName(event.target.value)}
            placeholder={t("profileNamePlaceholder")}
          />
        </label>
        {user ? (
          <Link className="button button--outline account-link" to="/account">
            {language === "ar" ? "إدارة حساب نور" : "Manage Noor account"}
          </Link>
        ) : (
          <Link className="button button--outline account-link" to="/auth/signup">
            {t("profileCreateAccount")}
          </Link>
        )}
      </section>
      {!user && (
        <aside className="guest-account-invitation" aria-label={t("profileCreateAccount")}>
          <span className="eyebrow">
            {isGuest ? t("authContinueAsGuest") : t("profileNoAccount")}
          </span>
          <p>{t("profileGuestInvitation")}</p>
        </aside>
      )}
      <dialog
        aria-label={t("profileChooseAvatar")}
        className="noor-avatar-dialog"
        dir={language === "ar" ? "rtl" : "ltr"}
        lang={language}
        onCancel={(event) => {
          if (avatarSaving) event.preventDefault();
          else setAvatarEditorOpen(false);
        }}
        onClose={() => setAvatarEditorOpen(false)}
        ref={avatarDialogRef}
      >
        <div className="noor-avatar-dialog-content">
          <header className="noor-avatar-dialog-heading">
            <span className="eyebrow">{t("profileAvatarEdit")}</span>
          </header>
          <NoorAvatarPicker
            value={draftAvatar}
            onChange={setDraftAvatar}
            displayName={displayName || t("profileFriend")}
          />
          {!user && <p className="noor-avatar-guest-note">{t("profileAvatarGuestNote")}</p>}
          {avatarMessage && (
            <p className="noor-avatar-save-error" role="alert">
              {avatarMessage}
            </p>
          )}
          <div className="noor-avatar-dialog-actions">
            <button
              type="button"
              className="button button--outline"
              onClick={closeAvatarEditor}
              disabled={avatarSaving}
            >
              {t("profileAvatarCancel")}
            </button>
            <button
              type="button"
              className="button button--green"
              onClick={() => void saveAvatar()}
              disabled={avatarSaving}
            >
              {avatarSaving ? t("profileAvatarSaving") : t("profileAvatarSave")}
            </button>
          </div>
        </div>
      </dialog>
      {user ? (
        <ActivityHeatmap userId={user.id} language={language} />
      ) : (
        <section className="activity-heatmap-card activity-login-prompt">
          <div>
            <span className="eyebrow">
              {language === "ar" ? "رحلتك على نور" : "YOUR NOOR JOURNEY"}
            </span>
            <h2>{language === "ar" ? "النشاط" : "Activity"}</h2>
            <p>
              {language === "ar"
                ? "ثباتك وتقدمك على نور."
                : "Your consistency and progress on Noor."}
            </p>
            <Link className="button button--outline" to="/auth">
              {language === "ar" ? "سجّل الدخول لعرض نشاطك" : "Sign in to view your activity"}
            </Link>
          </div>
        </section>
      )}
      <div className="profile-columns">
        <section className="preferences-card">
          <div className="section-card-heading">
            <div>
              <span className="eyebrow">{t("profilePreferencesEyebrow")}</span>
              <h2>{t("profilePreferences")}</h2>
            </div>
          </div>
          <div className="preference-row">
            <span className="preference-icon">
              <span lang="ar">ع</span>
            </span>
            <span className="preference-label">
              <strong>{t("profileLanguage")}</strong>
              <small>{t("profileArabicDirection")}</small>
            </span>
            <span className="demo-pill">
              {language === "ar" ? t("profileLanguageName") : t("profileLanguageEnglish")}
            </span>
          </div>
          <div className="preference-row">
            <span className="preference-icon">
              {darkMode ? <Moon size={16} /> : <Sun size={16} />}
            </span>
            <span className="preference-label">
              <strong>{t("profileAppearance")}</strong>
              <small>{darkMode ? t("profileDark") : t("profileLight")}</small>
            </span>
            <span className="demo-pill">{t("profileLampTip")}</span>
          </div>
          <div className="local-data-note">
            <Check size={15} />
            <span>{t("profileLocalNote")}</span>
          </div>
        </section>
        <section className="progress-card">
          <div className="section-card-heading">
            <div>
              <span className="eyebrow">{t("profileJourney")}</span>
              <h2>{t("profileAtGlance")}</h2>
            </div>
          </div>
          <Link className="stat-row" to={`/quran/${progress.surahId}`}>
            <span className="stat-icon">
              <BookOpen size={17} />
            </span>
            <span>
              <strong>{t("profileReadingProgress")}</strong>
              <small>
                {progressChapter?.name_arabic ?? "الفاتحة"} ·{" "}
                {t("profileVerse").replace("{number}", String(progress.verse))}
              </small>
            </span>
            <ChevronRight size={17} />
          </Link>
          <div className="stat-row">
            <span className="stat-icon stat-icon--gold">
              <Check size={17} />
            </span>
            <span>
              <strong>{t("profilePrayersDone")}</strong>
              <small>
                {t("profileCompletedCount")
                  .replace("{count}", String(todayPrayers.length))
                  .replace("{total}", String(prayers.length))}
              </small>
            </span>
            <span className="stat-value">
              {todayPrayers.length}/{prayers.length}
            </span>
          </div>
          <div className="stat-row">
            <span className="stat-icon stat-icon--rose">
              <span>♡</span>
            </span>
            <span>
              <strong>{t("profileSavedVerses")}</strong>
              <small>{t("profileSavedCount").replace("{count}", String(bookmarks.length))}</small>
            </span>
            <span className="stat-value">{bookmarks.length}</span>
          </div>
          <div className="stat-row">
            <span className="stat-icon">
              <span>♫</span>
            </span>
            <span>
              <strong>{t("profileFavoriteReciters")}</strong>
              <small>
                {favoriteNames.map((item) => item.name).join("، ") || t("profileSaveReciter")}
              </small>
            </span>
          </div>
        </section>
      </div>
      <section className="profile-journey-panels" aria-label={t("profileJourney") }>
        <article className="profile-journey-panel">
          <div className="section-card-heading">
            <div>
              <span className="eyebrow">{t("profileGoalEyebrow")}</span>
              <h2>{t("profileDailyGoal")}</h2>
            </div>
            <Target size={22} aria-hidden="true" />
          </div>
          <p className="profile-goal-value">
            {wirdProgress}/{wird.goal} {wird.unit === "pages" ? t("profilePages") : t("profileVerses")}
          </p>
          <div className="profile-goal-track" role="progressbar" aria-valuemin={0} aria-valuemax={wird.goal} aria-valuenow={Math.min(wirdProgress, wird.goal)}>
            <span style={{ width: `${Math.min(100, Math.round((wirdProgress / Math.max(1, wird.goal)) * 100))}%` }} />
          </div>
          <small>{t("profileStreak").replace("{count}", String(wirdStreak))}</small>
        </article>
        <article className="profile-journey-panel">
          <div className="section-card-heading">
            <div>
              <span className="eyebrow">{t("profileAchievementsEyebrow")}</span>
              <h2>{t("profileAchievements")}</h2>
            </div>
            <Trophy size={22} aria-hidden="true" />
          </div>
          <div className="profile-achievement-list">
            <span className={wirdProgress > 0 ? "is-earned" : ""}>{wirdProgress > 0 ? "✓" : "○"} {t("profileAchievementDaily")}</span>
            <span className={wirdStreak >= 7 ? "is-earned" : ""}>{wirdStreak >= 7 ? "✓" : "○"} {t("profileAchievementSteady")}</span>
            <span className={bookmarks.length > 0 ? "is-earned" : ""}>{bookmarks.length > 0 ? "✓" : "○"} {t("profileAchievementBookmark")}</span>
          </div>
        </article>
      </section>
      <section className="bookmarks-section">
        <div className="section-card-heading">
          <div>
            <span className="eyebrow">{t("profileBookmarksEyebrow")}</span>
            <h2>{t("profileBookmarksTitle")}</h2>
          </div>
          {bookmarks.length > 0 && (
            <>
              <span className="bookmark-count">
                {bookmarks.length} · {t("profileSavedVerses")}
              </span>
              <label className="bookmark-filter">
                {language === "ar" ? "تصفية المجموعة" : "Filter collection"}
                <select
                  value={bookmarkFilter}
                  onChange={(event) => setBookmarkFilter(event.target.value)}
                >
                  <option value="all">{language === "ar" ? "الكل" : "All"}</option>
                  {[...new Set(bookmarks.map((item) => item.collection || "مفضلاتي"))].map(
                    (name) => (
                      <option key={name}>{name}</option>
                    ),
                  )}
                </select>
              </label>
            </>
          )}
        </div>
        {bookmarks.length === 0 ? (
          <div className="empty-panel bookmark-empty">{t("profileBookmarkEmpty")}</div>
        ) : (
          <div className="bookmark-grid">
            {bookmarks
              .filter(
                (item) =>
                  bookmarkFilter === "all" || (item.collection || "مفضلاتي") === bookmarkFilter,
              )
              .map((bookmark) => {
                const [surah] = bookmark.key.split(":");
                return (
                  <Link
                    className="bookmark-card"
                    key={bookmark.key}
                    to={`/quran/${surah}?verse=${bookmark.key.split(":")[1]}`}
                  >
                    <span className="bookmark-ref">
                      {bookmark.collection || "مفضلاتي"} · {bookmark.surahName} · {bookmark.key}
                    </span>
                    <p className="bookmark-arabic" lang="ar" dir="rtl">
                      {bookmark.arabic}
                    </p>
                    {bookmark.note && <p className="bookmark-note">{bookmark.note}</p>}
                    <span className="bookmark-open">
                      {t("profileOpenSurah")} <ArrowRight size={14} />
                    </span>
                  </Link>
                );
              })}
          </div>
        )}
      </section>
      <section className="profile-clear-data">
        <div>
          <h2>{t("profileClearTitle")}</h2>
          <p>{t("profileClearDescription")}</p>
          <Link to="/privacy">{t("profilePrivacyLink")}</Link>
        </div>
        {!confirmClear ? (
          <button
            type="button"
            className="button button--outline"
            onClick={() => setConfirmClear(true)}
          >
            {t("profileClearAction")}
          </button>
        ) : (
          <div
            className="profile-clear-confirm"
            role="group"
            aria-labelledby="profile-clear-confirm-text"
          >
            <p id="profile-clear-confirm-text">{t("profileClearConfirm")}</p>
            {clearError && <p role="alert">{t("storageClearError")}</p>}
            <button type="button" className="button button--green" onClick={clearMyData}>
              {t("profileClearConfirmAction")}
            </button>
            <button
              type="button"
              className="button button--outline"
              onClick={() => setConfirmClear(false)}
            >
              {t("profileClearCancel")}
            </button>
          </div>
        )}
      </section>
      <HelpfulPulse language={language} />
      <p className="quiet-note">{t("profileQuietNote")}</p>
    </div>
  );
}
