import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "../contexts/AuthContext";
import { useAdminRole } from "../components/AdminRoute";
import { useLanguage } from "../i18n/LanguageContext";
import { requireSupabase } from "../lib/supabase";
import {
  saveLearningActivity,
  setLearningActivityStatus,
  type ContentStatus,
  type LearningActivityRecord,
} from "../services/backend";

type LessonOption = { id: string; slug: string };
type ActivityType = LearningActivityRecord["activity_type"];
const PAGE_SIZE = 20;
const EDITOR_ROLES = new Set(["super_admin", "content_editor"]);

function isConfiguration(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const config = value as Record<string, unknown>;
  return Boolean(
    config.ar &&
    typeof config.ar === "object" &&
    !Array.isArray(config.ar) &&
    config.en &&
    typeof config.en === "object" &&
    !Array.isArray(config.en),
  );
}

export default function AdminActivitiesPage() {
  const { language } = useLanguage();
  const { user } = useAuth();
  const role = useAdminRole();
  const [activities, setActivities] = useState<LearningActivityRecord[]>([]);
  const [lessons, setLessons] = useState<LessonOption[]>([]);
  const [lessonSearch, setLessonSearch] = useState("");
  const [lessonId, setLessonId] = useState("");
  const [activityType, setActivityType] = useState<ActivityType>("quiz");
  const [sortOrder, setSortOrder] = useState("0");
  const [configurationText, setConfigurationText] = useState('{\n  "ar": {},\n  "en": {}\n}');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<ContentStatus | "all">("all");
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [workingId, setWorkingId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    if (!EDITOR_ROLES.has(role ?? "")) {
      setLoading(false);
      return;
    }
    let active = true;
    void (async () => {
      try {
        const { data, error: resultError } = await requireSupabase()
          .from("learning_lessons")
          .select("id,slug")
          .neq("publishing_status", "archived")
          .ilike("slug", `%${lessonSearch}%`)
          .order("slug")
          .limit(100);
        if (resultError) throw resultError;
        if (active) setLessons(data ?? []);
      } catch {
        if (active) setError(language === "ar" ? "تعذر تحميل الدروس." : "Could not load lessons.");
      }
    })();
    return () => {
      active = false;
    };
  }, [language, lessonSearch, reload, role]);

  useEffect(() => {
    if (!EDITOR_ROLES.has(role ?? "")) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setError("");
    void (async () => {
      try {
        let query = requireSupabase()
          .from("learning_activities")
          .select(
            "id,lesson_id,activity_type,sort_order,configuration,publishing_status,contributor_id,reviewer_id,reviewed_at,learning_lessons(slug)",
            { count: "exact" },
          )
          .order("updated_at", { ascending: false });
        if (statusFilter !== "all") query = query.eq("publishing_status", statusFilter);
        if (search) query = query.ilike("activity_type", `%${search}%`);
        const {
          data,
          count,
          error: resultError,
        } = await query.range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
        if (resultError) throw resultError;
        if (active) {
          setActivities((data ?? []) as LearningActivityRecord[]);
          setTotal(count ?? 0);
        }
      } catch {
        if (active)
          setError(language === "ar" ? "تعذر تحميل الأنشطة." : "Could not load activities.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [language, page, reload, role, search, statusFilter]);

  function resetForm() {
    setEditingId(null);
    setLessonId("");
    setActivityType("quiz");
    setSortOrder("0");
    setConfigurationText('{\n  "ar": {},\n  "en": {}\n}');
  }

  function editActivity(activity: LearningActivityRecord) {
    const parentLesson = Array.isArray(activity.learning_lessons)
      ? activity.learning_lessons[0]
      : activity.learning_lessons;
    if (!lessons.some((lesson) => lesson.id === activity.lesson_id)) {
      setLessons((current) => [
        { id: activity.lesson_id, slug: parentLesson?.slug ?? activity.lesson_id },
        ...current,
      ]);
    }
    setEditingId(activity.id);
    setLessonId(activity.lesson_id);
    setActivityType(activity.activity_type);
    setSortOrder(String(activity.sort_order));
    setConfigurationText(JSON.stringify(activity.configuration, null, 2));
    setError("");
    setMessage("");
  }

  async function saveActivity(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    const parsedOrder = Number(sortOrder);
    if (!Number.isInteger(parsedOrder) || parsedOrder < 0 || parsedOrder > 10000) {
      setSaving(false);
      setError(
        language === "ar" ? "ترتيب النشاط غير صالح." : "Sort order must be a non-negative integer.",
      );
      return;
    }
    let config: unknown;
    try {
      config = JSON.parse(configurationText);
    } catch {
      setSaving(false);
      setError(
        language === "ar"
          ? "إعدادات النشاط ليست JSON صالحًا."
          : "Activity configuration is not valid JSON.",
      );
      return;
    }
    if (!isConfiguration(config)) {
      setSaving(false);
      setError(
        language === "ar"
          ? "يجب توفير كائنَي ترجمة ar وen."
          : "Configuration must include Arabic and English objects.",
      );
      return;
    }
    const result = await saveLearningActivity({
      activityId: editingId,
      lessonId,
      activityType,
      sortOrder: parsedOrder,
      configuration: config,
    });
    if (result.error) {
      setError(result.error.message);
    } else if (!result.id) {
      setError(
        language === "ar"
          ? "لم يُرجع الخادم معرّف النشاط."
          : "The server did not return an activity ID.",
      );
    } else {
      resetForm();
      setMessage(language === "ar" ? "تم حفظ النشاط كمسودة." : "Activity saved as a draft.");
      setReload((value) => value + 1);
    }
    setSaving(false);
  }

  async function changeStatus(activity: LearningActivityRecord, target: ContentStatus) {
    const label =
      target === "review"
        ? language === "ar"
          ? "إرسال النشاط للمراجعة"
          : "Submit this activity for review"
        : target === "published"
          ? language === "ar"
            ? "نشر النشاط"
            : "Publish this activity"
          : target === "archived"
            ? language === "ar"
              ? "أرشفة النشاط"
              : "Archive this activity"
            : language === "ar"
              ? "إعادة النشاط لمسودة"
              : "Return this activity to draft";
    if (!window.confirm(`${label}?`)) return;
    setWorkingId(activity.id);
    setError("");
    setMessage("");
    const { error: statusError } = await setLearningActivityStatus(activity.id, target);
    if (statusError) setError(statusError.message);
    else {
      setMessage(language === "ar" ? "تم تحديث حالة النشاط." : "Activity status updated.");
      setReload((value) => value + 1);
    }
    setWorkingId("");
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSearch(searchText.trim().slice(0, 40));
    setPage(1);
  }

  if (!EDITOR_ROLES.has(role ?? "")) {
    return (
      <div className="page">
        <p className="auth-message auth-error" role="alert">
          {language === "ar"
            ? "صلاحية إدارة المحتوى مطلوبة."
            : "Content editor permission is required."}
        </p>
      </div>
    );
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const typeNames: Record<ActivityType, string> = {
    quiz: language === "ar" ? "اختبار" : "Quiz",
    reflection: language === "ar" ? "تأمل" : "Reflection",
    task: language === "ar" ? "مهمة" : "Task",
    vocabulary: language === "ar" ? "مفردات" : "Vocabulary",
  };
  const statusNames: Record<ContentStatus, string> = {
    draft: language === "ar" ? "مسودة" : "Draft",
    review: language === "ar" ? "قيد المراجعة" : "In review",
    published: language === "ar" ? "منشور" : "Published",
    archived: language === "ar" ? "مؤرشف" : "Archived",
  };

  return (
    <div className="page">
      <section className="page-heading">
        <div>
          <span className="eyebrow">
            {language === "ar" ? "أنشطة تعليمية" : "Learning activities"}
          </span>
          <h1>{language === "ar" ? "الأنشطة" : "Activities"}</h1>
          <p>
            {language === "ar"
              ? "تُحفظ الأنشطة بالعربية والإنجليزية، ولا تُنشر إلا بعد مراجعة مستقلة ونشر الدرس المرتبط."
              : "Activities require Arabic and English content, an independent review, and a published parent lesson."}
          </p>
        </div>
      </section>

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

      <form className="profile-card admin-edit-form" onSubmit={(event) => void saveActivity(event)}>
        <h2>
          {editingId
            ? language === "ar"
              ? "تعديل النشاط"
              : "Edit activity"
            : language === "ar"
              ? "إضافة نشاط"
              : "Add activity"}
        </h2>
        <label className="name-field">
          <span>{language === "ar" ? "بحث عن درس" : "Find a lesson"}</span>
          <input
            value={lessonSearch}
            onChange={(event) => setLessonSearch(event.target.value.trimStart().slice(0, 100))}
            maxLength={100}
          />
        </label>
        <label className="name-field">
          <span>{language === "ar" ? "الدرس" : "Lesson"}</span>
          <select value={lessonId} onChange={(event) => setLessonId(event.target.value)} required>
            <option value="">{language === "ar" ? "اختر درسًا" : "Select lesson"}</option>
            {lessons.map((lesson) => (
              <option key={lesson.id} value={lesson.id}>
                {lesson.slug}
              </option>
            ))}
          </select>
        </label>
        <label className="name-field">
          <span>{language === "ar" ? "نوع النشاط" : "Activity type"}</span>
          <select
            value={activityType}
            onChange={(event) => setActivityType(event.target.value as ActivityType)}
          >
            {(["quiz", "reflection", "task", "vocabulary"] as const).map((value) => (
              <option key={value} value={value}>
                {typeNames[value]}
              </option>
            ))}
          </select>
        </label>
        <label className="name-field">
          <span>{language === "ar" ? "ترتيب العرض" : "Display order"}</span>
          <input
            type="number"
            min="0"
            max="10000"
            value={sortOrder}
            onChange={(event) => setSortOrder(event.target.value)}
            required
          />
        </label>
        <label className="name-field admin-metadata-field">
          <span>{language === "ar" ? "المحتوى باللغتين (JSON)" : "Bilingual content (JSON)"}</span>
          <textarea
            rows={8}
            value={configurationText}
            onChange={(event) => setConfigurationText(event.target.value)}
            required
            spellCheck={false}
          />
        </label>
        <button
          className="button button--green"
          type="submit"
          disabled={saving || lessons.length === 0}
        >
          {saving
            ? language === "ar"
              ? "جارٍ الحفظ..."
              : "Saving..."
            : language === "ar"
              ? "حفظ كمسودة"
              : "Save as draft"}
        </button>
        {editingId && (
          <button className="button button--outline" type="button" onClick={resetForm}>
            {language === "ar" ? "إلغاء" : "Cancel"}
          </button>
        )}
      </form>

      <form className="admin-toolbar" onSubmit={submitSearch}>
        <label className="name-field">
          <span>{language === "ar" ? "بحث بنوع النشاط" : "Search activity type"}</span>
          <input
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
            maxLength={40}
          />
        </label>
        <label className="name-field">
          <span>{language === "ar" ? "الحالة" : "Status"}</span>
          <select
            value={statusFilter}
            onChange={(event) => {
              const value = event.target.value;
              if (
                value === "all" ||
                value === "draft" ||
                value === "review" ||
                value === "published" ||
                value === "archived"
              ) {
                setStatusFilter(value);
                setPage(1);
              }
            }}
          >
            <option value="all">{language === "ar" ? "الكل" : "All"}</option>
            <option value="draft">{language === "ar" ? "مسودة" : "Draft"}</option>
            <option value="review">{language === "ar" ? "قيد المراجعة" : "In review"}</option>
            <option value="published">{language === "ar" ? "منشور" : "Published"}</option>
            <option value="archived">{language === "ar" ? "مؤرشف" : "Archived"}</option>
          </select>
        </label>
        <button className="button button--outline" type="submit">
          {language === "ar" ? "بحث" : "Search"}
        </button>
      </form>

      {loading ? (
        <div className="loading-panel">
          <div className="spinner" />
        </div>
      ) : activities.length === 0 ? (
        <div className="empty-panel">
          {language === "ar" ? "لا توجد أنشطة." : "No activities found."}
        </div>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>{language === "ar" ? "النشاط" : "Activity"}</th>
                <th>{language === "ar" ? "الدرس" : "Lesson"}</th>
                <th>{language === "ar" ? "الحالة" : "Status"}</th>
                <th>{language === "ar" ? "الترجمات" : "Translations"}</th>
                <th>{language === "ar" ? "الإجراءات" : "Actions"}</th>
              </tr>
            </thead>
            <tbody>
              {activities.map((activity) => (
                <tr key={activity.id}>
                  <td>
                    <strong>{typeNames[activity.activity_type]}</strong>
                    <span>#{activity.sort_order}</span>
                  </td>
                  <td>
                    {(Array.isArray(activity.learning_lessons)
                      ? activity.learning_lessons[0]?.slug
                      : activity.learning_lessons?.slug) ?? activity.lesson_id}
                  </td>
                  <td>{statusNames[activity.publishing_status]}</td>
                  <td>
                    <details>
                      <summary>{language === "ar" ? "عرض JSON" : "View JSON"}</summary>
                      <pre>{JSON.stringify(activity.configuration, null, 2)}</pre>
                    </details>
                  </td>
                  <td>
                    <div className="admin-row-actions">
                      {(activity.publishing_status === "draft" ||
                        activity.publishing_status === "review") && (
                        <button
                          className="button button--outline"
                          type="button"
                          onClick={() => editActivity(activity)}
                        >
                          {language === "ar" ? "تعديل" : "Edit"}
                        </button>
                      )}
                      {activity.publishing_status === "draft" && (
                        <button
                          className="button button--outline"
                          type="button"
                          onClick={() => void changeStatus(activity, "review")}
                        >
                          {language === "ar" ? "إرسال للمراجعة" : "Submit for review"}
                        </button>
                      )}
                      {activity.publishing_status === "review" &&
                        (activity.contributor_id === user?.id ? (
                          <span>
                            {language === "ar"
                              ? "مراجعة مستقلة مطلوبة"
                              : "Independent review required"}
                          </span>
                        ) : (
                          <button
                            className="button button--green"
                            type="button"
                            disabled={workingId === activity.id}
                            onClick={() => void changeStatus(activity, "published")}
                          >
                            {language === "ar" ? "نشر" : "Publish"}
                          </button>
                        ))}
                      {activity.publishing_status === "published" && (
                        <button
                          className="button button--outline"
                          type="button"
                          onClick={() => void changeStatus(activity, "draft")}
                        >
                          {language === "ar" ? "إلغاء النشر" : "Unpublish"}
                        </button>
                      )}
                      {activity.publishing_status === "archived" ? (
                        <button
                          className="button button--outline"
                          type="button"
                          onClick={() => void changeStatus(activity, "draft")}
                        >
                          {language === "ar" ? "استعادة" : "Restore"}
                        </button>
                      ) : (
                        <button
                          className="button button--outline"
                          type="button"
                          onClick={() => void changeStatus(activity, "archived")}
                        >
                          {language === "ar" ? "أرشفة" : "Archive"}
                        </button>
                      )}
                    </div>
                  </td>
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
                ? `صفحة ${page} من ${totalPages} · ${total} نشاط`
                : `Page ${page} of ${totalPages} · ${total} activities`}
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
