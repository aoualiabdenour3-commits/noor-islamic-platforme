import { FormEvent, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import {
  getAccountPreferences,
  getProfileIdentity,
  deleteAuthenticatedAccount,
  signOut,
  updateAccountPreferences,
  updateDisplayName,
  type AccountPreferences,
} from "../services/backend";
import { writeStorage } from "../services/storage";
import { useLanguage } from "../i18n/LanguageContext";

export default function AccountPage() {
  const { user } = useAuth();
  const { language, setLanguage } = useLanguage();
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [preferences, setPreferences] = useState<AccountPreferences | null>(null);
  const [preferredLanguage, setPreferredLanguage] = useState<"ar" | "en">(language);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!user) return;
    void getProfileIdentity(user).then((profile) => {
      setDisplayName(profile.displayName);
      setEmail(profile.email);
      setPreferredLanguage(profile.preferredLanguage);
    });
    void getAccountPreferences(user).then(setPreferences);
  }, [user]);

  async function saveProfile(event: FormEvent) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (displayName.trim().length < 2) {
      setError(
        language === "ar"
          ? "اكتب اسمًا ظاهريًا من حرفين على الأقل."
          : "Enter a display name with at least 2 characters.",
      );
      return;
    }
    const result = await updateDisplayName(displayName);
    if (result.error) {
      setError(result.error.message);
      return;
    }
    writeStorage("noor.displayName", displayName.trim());
    const preferenceResult = await updateAccountPreferences(user!, {
      preferredLanguage,
      darkMode: preferences?.darkMode ?? false,
      fontSize: preferences?.fontSize ?? 30,
      showTranslation: preferences?.showTranslation ?? true,
      translationLanguage: preferences?.translationLanguage ?? "en",
      lineHeight: preferences?.lineHeight ?? 2.2,
      readerTheme: preferences?.readerTheme ?? "light",
      dailyWirdGoal: preferences?.dailyWirdGoal ?? 10,
      dailyWirdUnit: preferences?.dailyWirdUnit ?? "verses",
    });
    if (preferenceResult.error) {
      setError(preferenceResult.error.message);
      return;
    }
    setLanguage(preferredLanguage);
    setMessage(language === "ar" ? "تم حفظ الحساب والتفضيلات." : "Account and preferences saved.");
  }

  async function handleSignOut() {
    const result = await signOut();
    if (result.error) {
      setError(result.error.message);
      return;
    }
    navigate("/");
  }

  async function handleDeleteAccount() {
    setError("");
    setMessage("");
    setDeleting(true);
    const result = await deleteAuthenticatedAccount();
    setDeleting(false);
    if (result.error) {
      setError(result.error.message);
      return;
    }
    navigate("/", { replace: true });
  }

  return (
    <div className="page profile-page">
      <section className="page-heading">
        <div>
          <span className="eyebrow">
            {language === "ar" ? "إعدادات الحساب" : "Account settings"}
          </span>
          <h1>{language === "ar" ? "حسابك" : "Your account"}</h1>
          <p>
            {language === "ar"
              ? "حدّث اسمك وتفضيلاتك وبيانات حسابك."
              : "Update your name, preferences, and account details."}
          </p>
        </div>
      </section>
      <section className="profile-card">
        <div className="profile-user">
          <span className="eyebrow">
            {language === "ar" ? "البريد المرتبط بالحساب" : "Account email"}
          </span>
          <h2>{email}</h2>
          <p>
            {language === "ar"
              ? "تُستخدم هذه المعلومات لإدارة حسابك وتفضيلاتك."
              : "Your email is used to manage your account and preferences."}
          </p>
        </div>
        <form className="auth-form" onSubmit={saveProfile}>
          <label>
            الاسم
            <input
              maxLength={30}
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
            />
          </label>
          <label>
            {language === "ar" ? "اللغة المفضلة" : "Preferred language"}
            <select
              value={preferredLanguage}
              onChange={(event) => setPreferredLanguage(event.target.value as "ar" | "en")}
            >
              <option value="ar">العربية</option>
              <option value="en">English</option>
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              checked={preferences?.darkMode ?? false}
              onChange={(event) =>
                setPreferences((current) => ({
                  preferredLanguage,
                  darkMode: event.target.checked,
                  fontSize: current?.fontSize ?? 30,
                  showTranslation: current?.showTranslation ?? true,
                  translationLanguage: current?.translationLanguage ?? "en",
                  lineHeight: current?.lineHeight ?? 2.2,
                  readerTheme: current?.readerTheme ?? "light",
                  dailyWirdGoal: current?.dailyWirdGoal ?? 10,
                  dailyWirdUnit: current?.dailyWirdUnit ?? "verses",
                }))
              }
            />
            {language === "ar" ? "الوضع الداكن" : "Dark mode"}
          </label>
          {error && (
            <p className="auth-message auth-error" role="alert">
              {error}
            </p>
          )}
          {message && (
            <p className="auth-message" role="status">
              {message}
            </p>
          )}
          <button className="button button--green" type="submit">
            حفظ الاسم
          </button>
          <button
            className="button button--outline"
            type="button"
            onClick={() => void handleSignOut()}
          >
            تسجيل الخروج
          </button>
        </form>
      </section>
      <section className="profile-clear-data" aria-labelledby="delete-account-heading">
        <div>
          <h2 id="delete-account-heading">{language === "ar" ? "حذف الحساب" : "Delete account"}</h2>
          <p>
            {language === "ar"
              ? "يحذف هذا الإجراء الحساب والبيانات المرتبطة به ولا يمكن التراجع عنه."
              : "This permanently deletes the account and associated data. This cannot be undone."}
          </p>
        </div>
        {!confirmDelete ? (
          <button
            type="button"
            className="button button--outline"
            onClick={() => setConfirmDelete(true)}
          >
            {language === "ar" ? "حذف حسابي" : "Delete my account"}
          </button>
        ) : (
          <div className="profile-clear-confirm" role="group">
            <p>{language === "ar" ? "هل تريد الحذف نهائيًا؟" : "Delete permanently?"}</p>
            <button
              type="button"
              className="button button--green"
              disabled={deleting}
              onClick={() => void handleDeleteAccount()}
            >
              {deleting
                ? language === "ar"
                  ? "جارٍ الحذف…"
                  : "Deleting…"
                : language === "ar"
                  ? "نعم، احذف الحساب"
                  : "Yes, delete account"}
            </button>
            <button
              type="button"
              className="button button--outline"
              disabled={deleting}
              onClick={() => setConfirmDelete(false)}
            >
              {language === "ar" ? "إلغاء" : "Cancel"}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
