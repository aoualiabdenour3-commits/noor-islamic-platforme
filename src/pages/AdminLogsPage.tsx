import { useEffect, useState, type FormEvent } from "react";
import { useLanguage } from "../i18n/LanguageContext";
import { requireSupabase } from "../lib/supabase";

type ActivityLog = {
  id: number;
  actor_id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata: { operation?: string };
  occurred_at: string;
};

const PAGE_SIZE = 30;
const ENTITY_TYPES = [
  "app_admin_roles",
  "content_categories",
  "learning_stories",
  "story_translations",
  "learning_lessons",
  "lesson_translations",
  "learning_activities",
  "content_assets",
  "quran_surahs",
  "quran_reciters",
  "quran_audio_references",
];

export default function AdminLogsPage() {
  const { language } = useLanguage();
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState("");
  const [entityType, setEntityType] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    void (async () => {
      try {
        let query = requireSupabase()
          .from("admin_activity_logs")
          .select("id,actor_id,action,entity_type,entity_id,metadata,occurred_at", {
            count: "exact",
          })
          .order("occurred_at", { ascending: false });
        if (search) query = query.ilike("action", `%${search}%`);
        if (entityType) query = query.eq("entity_type", entityType);
        const {
          data,
          count,
          error: resultError,
        } = await query.range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
        if (resultError) throw resultError;
        if (active) {
          setLogs((data ?? []) as ActivityLog[]);
          setTotal(count ?? 0);
        }
      } catch {
        if (active)
          setError(
            language === "ar" ? "تعذر تحميل سجل النشاط." : "Could not load the activity log.",
          );
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [entityType, language, page, search]);

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setSearch(searchText.trim().slice(0, 100));
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="page">
      <section className="page-heading">
        <div>
          <span className="eyebrow">
            {language === "ar" ? "سجل تدقيق موجز" : "Minimal audit trail"}
          </span>
          <h1>{language === "ar" ? "سجل النشاط الإداري" : "Administrative activity"}</h1>
          <p>
            {language === "ar"
              ? "لا يتم حفظ محتوى السجلات أو بيانات المستخدم الحساسة."
              : "Content values and sensitive user details are intentionally excluded."}
          </p>
        </div>
      </section>

      <form className="admin-toolbar" onSubmit={submitSearch}>
        <label className="name-field">
          <span>{language === "ar" ? "بحث بنوع الإجراء" : "Search action"}</span>
          <input
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
            maxLength={100}
          />
        </label>
        <label className="name-field">
          <span>{language === "ar" ? "نوع السجل" : "Entity type"}</span>
          <select
            value={entityType}
            onChange={(event) => {
              setEntityType(event.target.value);
              setPage(1);
            }}
          >
            <option value="">{language === "ar" ? "الكل" : "All"}</option>
            {ENTITY_TYPES.map((value) => (
              <option key={value} value={value}>
                {value.split("_").join(" ")}
              </option>
            ))}
          </select>
        </label>
        <button className="button button--outline" type="submit">
          {language === "ar" ? "بحث" : "Search"}
        </button>
      </form>

      {error && (
        <p className="auth-message auth-error" role="alert">
          {error}
        </p>
      )}
      {loading ? (
        <div className="loading-panel">
          <div className="spinner" />
        </div>
      ) : logs.length === 0 ? (
        <div className="empty-panel">
          {language === "ar" ? "لا توجد أحداث مسجلة." : "No recorded events."}
        </div>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>{language === "ar" ? "الوقت" : "Time"}</th>
                <th>{language === "ar" ? "الإجراء" : "Action"}</th>
                <th>{language === "ar" ? "الكيان" : "Entity"}</th>
                <th>{language === "ar" ? "المنفذ" : "Actor"}</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log.id}>
                  <td>{new Date(log.occurred_at).toLocaleString(language)}</td>
                  <td>
                    <strong>{log.action}</strong>
                  </td>
                  <td>
                    {log.entity_type}
                    {log.entity_id ? <span>{log.entity_id}</span> : null}
                  </td>
                  <td>{log.actor_id.slice(0, 8)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="admin-pagination">
            <button
              className="button button--outline"
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((value) => value - 1)}
            >
              {language === "ar" ? "السابق" : "Previous"}
            </button>
            <span>
              {language === "ar"
                ? `صفحة ${page} من ${totalPages} · ${total} حدث`
                : `Page ${page} of ${totalPages} · ${total} events`}
            </span>
            <button
              className="button button--outline"
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((value) => value + 1)}
            >
              {language === "ar" ? "التالي" : "Next"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
