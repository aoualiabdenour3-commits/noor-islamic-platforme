import { useEffect, useState } from "react";
import { useLanguage } from "../i18n/LanguageContext";
import { requireSupabase } from "../lib/supabase";

type DashboardStats = {
  total_users: number;
  published_stories: number;
  draft_stories: number;
  lessons: number;
  categories: number;
};

const EMPTY_STATS: DashboardStats = {
  total_users: 0,
  published_stories: 0,
  draft_stories: 0,
  lessons: 0,
  categories: 0,
};

export default function AdminDashboardPage() {
  const { language } = useLanguage();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const { data, error: resultError } = await requireSupabase().rpc("admin_dashboard_stats");
        if (resultError) throw resultError;
        if (active) setStats({ ...EMPTY_STATS, ...(data as DashboardStats) });
      } catch {
        if (active) {
          setError(
            language === "ar"
              ? "تعذر تحميل إحصاءات لوحة الإدارة."
              : "Could not load dashboard statistics.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [language]);

  const labels =
    language === "ar"
      ? [
          "المستخدمون المسجلون",
          "القصص المنشورة",
          "مسودات القصص",
          "الدروس التعليمية",
          "فئات المحتوى",
        ]
      : [
          "Registered users",
          "Published stories",
          "Story drafts",
          "Educational lessons",
          "Content categories",
        ];

  const values = stats
    ? [
        stats.total_users,
        stats.published_stories,
        stats.draft_stories,
        stats.lessons,
        stats.categories,
      ]
    : [];

  return (
    <div className="page admin-dashboard-page">
      <section className="page-heading">
        <div>
          <span className="eyebrow">{language === "ar" ? "إدارة نور" : "NOOR administration"}</span>
          <h1>{language === "ar" ? "لوحة الإدارة" : "Admin dashboard"}</h1>
          <p>
            {language === "ar"
              ? "إحصاءات مباشرة من قاعدة البيانات؛ لا تتوفر بيانات نشاط موثوقة حاليًا."
              : "Live database counts. Reliable active-user analytics are not currently available."}
          </p>
        </div>
      </section>

      {error && (
        <p className="auth-message auth-error" role="alert">
          {error}
        </p>
      )}
      {loading ? (
        <div className="loading-panel">
          <div className="spinner" />
        </div>
      ) : stats ? (
        <section
          className="admin-stat-grid"
          aria-label={language === "ar" ? "إحصاءات المنصة" : "Platform statistics"}
        >
          {labels.map((label, index) => (
            <article className="admin-stat-card" key={label}>
              <span>{label}</span>
              <strong>{values[index].toLocaleString(language === "ar" ? "ar" : "en")}</strong>
            </article>
          ))}
        </section>
      ) : null}
    </div>
  );
}
