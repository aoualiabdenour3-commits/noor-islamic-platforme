import { FormEvent, useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import {
  requestPasswordReset,
  verifyPasswordRecoveryOtp,
  signInWithPassword,
  signUpWithPassword,
  updatePassword,
} from "../services/backend";
import { useLanguage } from "../i18n/LanguageContext";

type AuthMode = "login" | "signup" | "reset";

export default function AuthPage() {
  const params = useParams();
  const [searchParams] = useSearchParams();
  const modeParam = params.mode as AuthMode | undefined;
  const mode: AuthMode = modeParam === "signup" || modeParam === "reset" ? modeParam : "login";
  const recovery = searchParams.get("mode") === "recovery";
  const { configured, user, continueAsGuest } = useAuth();
  const { language, t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const callback = location.pathname === "/auth/callback";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [preferredLanguage, setPreferredLanguage] = useState<"ar" | "en">(language);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [recoveryStep, setRecoveryStep] = useState<"email" | "otp" | "password">("email");
  const [otp, setOtp] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => setResendCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  useEffect(() => {
    if (recovery && user)
      setMessage(language === "ar" ? "أدخل كلمة مرور جديدة." : "Enter a new password.");
    if (recovery && user) setRecoveryStep("password");
  }, [language, recovery, user]);

  useEffect(() => {
    setPreferredLanguage(language);
  }, [language]);

  useEffect(() => {
    if (user && !recovery) {
      const requested = (location.state as { from?: string } | null)?.from;
      navigate(
        mode === "signup" ? "/onboarding" : requested === "/account" ? "/account" : "/dashboard",
        { replace: true },
      );
    }
  }, [location.state, mode, navigate, recovery, user]);

  useEffect(() => {
    if (!callback) return;
    if (user) {
      navigate("/dashboard", { replace: true });
      return;
    }
    const timer = window.setTimeout(() => {
      setMessage(
        language === "ar"
          ? "تعذّر إكمال رابط المصادقة. اطلب رابطًا جديدًا."
          : "The authentication link could not be completed. Request a new link.",
      );
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [callback, language, navigate, user]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setMessage("");

    const normalizedEmail = email.trim().toLowerCase();
    if (
      mode !== "reset" &&
      mode !== "signup" &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
    ) {
      setError(language === "ar" ? "أدخل بريدًا إلكترونيًا صالحًا." : "Enter a valid email address.");
      return;
    }
    if (mode === "reset" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError(language === "ar" ? "أدخل بريدًا إلكترونيًا صالحًا." : "Enter a valid email address.");
      return;
    }
    if (!recovery && mode === "signup" && displayName.trim().length < 2) {
      setError(
        language === "ar"
          ? "اكتب اسمًا ظاهريًا من حرفين على الأقل."
          : "Enter a display name with at least 2 characters.",
      );
      return;
    }
    if (!recovery && mode !== "reset" && password.length < 8) {
      setError(
        language === "ar"
          ? "يجب أن تتكون كلمة المرور من 8 أحرف على الأقل."
          : "Password must contain at least 8 characters.",
      );
      return;
    }
    if (!recovery && mode === "signup" && !/(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}/.test(password)) {
      setError(
        language === "ar"
          ? "استخدم 8 أحرف على الأقل، وتتضمن حرفًا إنجليزيًا صغيرًا وكبيرًا ورقمًا."
          : "Use at least 8 characters with a lowercase letter, uppercase letter, and number.",
      );
      return;
    }
    if (mode === "signup" && password !== confirmPassword) {
      setError(language === "ar" ? "كلمتا المرور غير متطابقتين." : "Passwords do not match.");
      return;
    }
    if ((recovery || (mode === "reset" && recoveryStep === "password")) && password.length < 8) {
      setError(
        language === "ar"
          ? "يجب أن تتكون كلمة المرور من 8 أحرف على الأقل."
          : "Password must contain at least 8 characters.",
      );
      return;
    }
    if ((recovery || (mode === "reset" && recoveryStep === "password")) && password !== confirmPassword) {
      setError(language === "ar" ? "كلمتا المرور غير متطابقتين." : "Passwords do not match.");
      return;
    }

    setSubmitting(true);
    if (!configured) {
      setError(
        language === "ar"
          ? "خدمة الحسابات غير متاحة حاليًا. يمكنك المتابعة كضيف أو المحاولة لاحقًا."
          : "Account services are unavailable right now. You can continue as a guest or try again later.",
      );
      setSubmitting(false);
      return;
    }
    if (mode === "reset" && recoveryStep === "otp") {
      if (!/^\d{6}$/.test(otp)) {
        setError(language === "ar" ? "أدخل رمزًا من 6 أرقام." : "Enter the 6-digit code.");
        setSubmitting(false);
        return;
      }
      const result = await verifyPasswordRecoveryOtp(normalizedEmail, otp);
      setError(result.error?.message ?? "");
      if (!result.error) {
        setRecoveryStep("password");
        setMessage(language === "ar" ? "تم التحقق. أنشئ كلمة مرور جديدة." : "Verified. Create a new password.");
      }
    } else if ((recovery && user) || (mode === "reset" && recoveryStep === "password" && user)) {
      const result = await updatePassword(password);
      setError(result.error?.message ?? "");
      if (!result.error) {
        setMessage(language === "ar" ? "تم تحديث كلمة المرور." : "Password updated.");
        setPassword("");
      }
    } else if (mode === "reset") {
      const result = await requestPasswordReset(normalizedEmail);
      setError(result.error?.message ?? "");
      if (!result.error) {
        setMessage(
          language === "ar"
            ? "تم إرسال رمز من 6 أرقام إلى بريدك."
            : "A 6-digit verification code was sent to your email.",
        );
        setRecoveryStep("otp");
        setResendCooldown(60);
      }
    } else if (mode === "signup") {
      const result = await signUpWithPassword(
        normalizedEmail,
        password,
        displayName,
        preferredLanguage,
      );
      setError(result.error?.message ?? "");
      if (!result.error && result.data?.session) navigate("/onboarding", { replace: true });
      else if (!result.error) {
        setError(
          language === "ar"
            ? "تعذّر تسجيل الدخول تلقائيًا. تحقّق من إعدادات المصادقة أو حاول مجددًا."
            : "Automatic sign-in failed. Check the authentication settings or try again.",
        );
      }
    } else {
      const result = await signInWithPassword(normalizedEmail, password);
      setError(result.error?.message ?? "");
      if (!result.error) navigate("/dashboard", { replace: true });
    }
    setSubmitting(false);
  }

  const title = recovery
    ? language === "ar"
      ? "كلمة مرور جديدة"
      : "New password"
    : mode === "signup"
      ? language === "ar"
        ? "إنشاء حساب"
        : "Create account"
      : mode === "reset"
        ? language === "ar"
          ? "استعادة كلمة المرور"
          : "Reset password"
        : language === "ar"
          ? "تسجيل الدخول"
          : "Sign in";

  return (
    <main
      className="privacy-page auth-page"
      lang={language}
      dir={language === "ar" ? "rtl" : "ltr"}
    >
      <header className="privacy-header">
        <Link className="privacy-brand" to="/" aria-label="Noor">
          <img src="/noor-logo.png" width="40" height="40" alt="" />
          <span>نور</span>
        </Link>
        <Link className="auth-back-home" to="/">
          {language === "ar" ? "العودة إلى الرئيسية" : "Back to Home"}
        </Link>
      </header>
      <article className="privacy-content auth-card">
        <h1>{title}</h1>
        {!recovery && mode !== "reset" && (
          <div
            className="auth-tabs"
            role="tablist"
            aria-label={language === "ar" ? "اختيار المصادقة" : "Authentication options"}
          >
            <Link
              role="tab"
              aria-selected={mode === "login"}
              className={mode === "login" ? "active" : ""}
              to="/auth"
            >
              {language === "ar" ? "تسجيل الدخول" : "Log In"}
            </Link>
            <Link
              role="tab"
              aria-selected={mode === "signup"}
              className={mode === "signup" ? "active" : ""}
              to="/auth/signup"
            >
              {language === "ar" ? "إنشاء حساب" : "Sign Up"}
            </Link>
          </div>
        )}
        {!configured && (
          <p className="prayer-location-message" role="status">
            {language === "ar"
              ? "يمكنك استخدام نور كضيف، أو المحاولة لاحقًا لإنشاء حساب."
              : "You can use Noor as a guest, or try again later to create an account."}
          </p>
        )}
        <form className="auth-form" onSubmit={submit}>
          {mode === "reset" && recoveryStep === "otp" ? (
            <label>
              {language === "ar" ? "رمز التحقق" : "Verification code"}
              <input inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="one-time-code" value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))} required />
              <small>{language === "ar" ? "ينتهي الرمز خلال المدة المحددة في إعدادات Supabase." : "The code expires according to your Supabase Auth email settings."}</small>
            </label>
          ) : (recovery && user) || (mode === "reset" && recoveryStep === "password" && user) ? (
            <>
              <label>
                {language === "ar" ? "كلمة المرور الجديدة" : "New password"}
                <span className="password-field">
                  <input type={showPassword ? "text" : "password"} minLength={8} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
                  <button type="button" onClick={() => setShowPassword((value) => !value)}>{showPassword ? (language === "ar" ? "إخفاء" : "Hide") : (language === "ar" ? "إظهار" : "Show")}</button>
                </span>
              </label>
              <label>
                {language === "ar" ? "تأكيد كلمة المرور" : "Confirm password"}
                <input type={showConfirmPassword ? "text" : "password"} minLength={8} autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required />
              </label>
            </>
          ) : mode === "reset" ? (
            <label>
              {language === "ar" ? "البريد الإلكتروني" : "Email"}
              <input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </label>
          ) : (
            <>
              {mode === "signup" && (
                <label>
                  {language === "ar" ? "الاسم" : "Name"}
                  <input
                    type="text"
                    maxLength={30}
                    autoComplete="name"
                    value={displayName}
                    onChange={(event) => setDisplayName(event.target.value)}
                    required
                  />
                </label>
              )}
              {mode === "signup" && (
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
              )}
              <label>
                {language === "ar" ? "البريد الإلكتروني" : "Email"}
                <input
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                />
              </label>
              <label>
                {language === "ar" ? "كلمة المرور" : "Password"}
                <span className="password-field">
                  <input
                    type={showPassword ? "text" : "password"}
                    minLength={8}
                    autoComplete={mode === "signup" ? "new-password" : "current-password"}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                  />
                  <button type="button" onClick={() => setShowPassword((value) => !value)}>
                    {showPassword
                      ? language === "ar"
                        ? "إخفاء"
                        : "Hide"
                      : language === "ar"
                        ? "إظهار"
                        : "Show"}
                  </button>
                </span>
              </label>
              {mode === "signup" && (
                <label>
                  {language === "ar" ? "تأكيد كلمة المرور" : "Confirm password"}
                  <span className="password-field">
                    <input
                      type={showConfirmPassword ? "text" : "password"}
                      minLength={8}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(event) => setConfirmPassword(event.target.value)}
                      required
                    />
                    <button type="button" onClick={() => setShowConfirmPassword((value) => !value)}>
                      {showConfirmPassword
                        ? language === "ar"
                          ? "إخفاء"
                          : "Hide"
                        : language === "ar"
                          ? "إظهار"
                          : "Show"}
                    </button>
                  </span>
                </label>
              )}
            </>
          )}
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
          <button className="button button--green" type="submit" disabled={submitting}>
            {submitting ? (language === "ar" ? "جارٍ التنفيذ…" : "Please wait…") : title}
          </button>
          {mode === "reset" && recoveryStep === "otp" && (
            <button type="button" className="button button--outline" disabled={resendCooldown > 0 || submitting} onClick={async () => { setSubmitting(true); const result = await requestPasswordReset(email.trim().toLowerCase()); setError(result.error?.message ?? ""); if (!result.error) { setMessage(language === "ar" ? "تم إرسال رمز جديد." : "A new code was sent."); setResendCooldown(60); } setSubmitting(false); }}>
              {resendCooldown > 0 ? `${language === "ar" ? "إعادة الإرسال بعد" : "Resend in"} ${resendCooldown}s` : (language === "ar" ? "إعادة إرسال الرمز" : "Resend code")}
            </button>
          )}
        </form>
        <div className="auth-links">
          {mode !== "login" && (
            <Link to="/auth">{language === "ar" ? "تسجيل الدخول" : "Sign in"}</Link>
          )}
          {mode === "login" && (
            <Link to="/auth/reset">
              {language === "ar" ? "نسيت كلمة المرور؟" : "Forgot password?"}
            </Link>
          )}
          {mode !== "signup" && (
            <Link to="/auth/signup">{language === "ar" ? "إنشاء حساب" : "Create account"}</Link>
          )}
        </div>
        {!recovery && mode !== "reset" && (
          <button
            type="button"
            className="button button--outline auth-guest-button"
            onClick={() => {
              continueAsGuest();
              navigate("/onboarding", { replace: true });
            }}
          >
            {t("authContinueAsGuest")}
          </button>
        )}
      </article>
    </main>
  );
}
