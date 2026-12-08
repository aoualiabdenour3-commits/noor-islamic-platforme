import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { useLanguage } from "../i18n/LanguageContext";
import { useAuth } from "../contexts/AuthContext";
import { useAdminRole } from "../components/AdminRoute";
import {
  createLessonDraft,
  createStoryDraft,
  deleteContentMedia,
  publishLesson,
  publishStory,
  recordContentAsset,
  setContentCategory,
  setContentStatus,
  submitLessonForReview,
  submitStoryForReview,
  updateLessonDraft,
  updateStoryDraft,
  uploadContentMedia,
  type LessonRecord,
  type StoryRecord,
  type ContentStatus,
} from "../services/backend";
import { requireSupabase } from "../lib/supabase";

type CategoryOption = {
  id: string;
  name_ar: string;
  name_en: string | null;
  active: boolean;
};

const PAGE_SIZE = 20;

function statusLabel(status: ContentStatus, language: string) {
  if (language !== "ar") return status;
  const labels: Record<ContentStatus, string> = {
    draft: "مسودة",
    review: "قيد المراجعة",
    published: "منشور",
    archived: "مؤرشف",
  };
  return labels[status];
}

function isAgeGroup(value: string): value is LessonRecord["age_group"] {
  return value === "children" || value === "teen" || value === "adult" || value === "all";
}

export default function AdminContentPage() {
  const { language } = useLanguage();
  const { user } = useAuth();
  const role = useAdminRole();
  const [stories, setStories] = useState<StoryRecord[]>([]);
  const [lessons, setLessons] = useState<LessonRecord[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState<ContentStatus | "all">("all");
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [storyTotal, setStoryTotal] = useState(0);
  const [lessonTotal, setLessonTotal] = useState(0);
  const [selectedStory, setSelectedStory] = useState<string>("");
  const [contentType, setContentType] = useState<"story" | "lesson">("story");
  const [categoryId, setCategoryId] = useState("");
  const [slug, setSlug] = useState("");
  const [ageGroup, setAgeGroup] = useState<LessonRecord["age_group"]>("all");
  const [primaryLanguage, setPrimaryLanguage] = useState<"ar" | "en">("ar");
  const [titleAr, setTitleAr] = useState("");
  const [bodyAr, setBodyAr] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [bodyEn, setBodyEn] = useState("");
  const [sourceText, setSourceText] = useState("");
  const [savingDraft, setSavingDraft] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const loadStories = useCallback(async () => {
    setLoading(true);
    try {
      const supabase = requireSupabase();
      const from = (page - 1) * PAGE_SIZE;
      let storyQuery = supabase
        .from("learning_stories")
        .select("*, story_translations(*)", { count: "exact" })
        .order("updated_at", { ascending: false })
        .range(from, from + PAGE_SIZE - 1);
      let lessonQuery = supabase
        .from("learning_lessons")
        .select("*, lesson_translations(*)", { count: "exact" })
        .order("updated_at", { ascending: false })
        .range(from, from + PAGE_SIZE - 1);
      if (statusFilter !== "all") {
        storyQuery = storyQuery.eq("publishing_status", statusFilter);
        lessonQuery = lessonQuery.eq("publishing_status", statusFilter);
      }
      if (search) {
        storyQuery = storyQuery.ilike("slug", `%${search}%`);
        lessonQuery = lessonQuery.ilike("slug", `%${search}%`);
      }
      const [storyResult, lessonResult] = await Promise.all([storyQuery, lessonQuery]);
      if (storyResult.error) throw storyResult.error;
      if (lessonResult.error) throw lessonResult.error;
      setStories((storyResult.data ?? []) as unknown as StoryRecord[]);
      setLessons((lessonResult.data ?? []) as unknown as LessonRecord[]);
      setStoryTotal(storyResult.count ?? 0);
      setLessonTotal(lessonResult.count ?? 0);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : String(loadError));
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter]);

  useEffect(() => {
    setError("");
    void loadStories();
  }, [loadStories]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const { data, error: resultError } = await requireSupabase()
          .from("content_categories")
          .select("id,name_ar,name_en,active")
          .order("sort_order", { ascending: true });
        if (resultError) throw resultError;
        if (active) setCategories(data ?? []);
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : String(loadError));
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  async function submitForReview(storyId: string) {
    setError("");
    setMessage("");
    const result = await submitStoryForReview(storyId);
    if (result.error) setError(result.error.message);
    else setMessage(language === "ar" ? "تم إرسال القصة للمراجعة." : "Story submitted for review.");
    await loadStories();
  }

  async function publish(storyId: string) {
    setError("");
    setMessage("");
    const result = await publishStory(storyId);
    if (result.error) setError(result.error.message);
    else setMessage(language === "ar" ? "تم نشر القصة." : "Story published.");
    await loadStories();
  }

  async function submitLesson(lessonId: string) {
    setError("");
    setMessage("");
    const result = await submitLessonForReview(lessonId);
    if (result.error) setError(result.error.message);
    else
      setMessage(language === "ar" ? "تم إرسال الدرس للمراجعة." : "Lesson submitted for review.");
    await loadStories();
  }

  async function publishLessonContent(lessonId: string) {
    setError("");
    setMessage("");
    const result = await publishLesson(lessonId);
    if (result.error) setError(result.error.message);
    else setMessage(language === "ar" ? "تم نشر الدرس." : "Lesson published.");
    await loadStories();
  }

  async function changeContentStatus(
    entityType: "story" | "lesson",
    entityId: string,
    targetStatus: "draft" | "archived",
  ) {
    const label =
      targetStatus === "archived"
        ? language === "ar"
          ? "أرشفة المحتوى"
          : "Archive this content"
        : language === "ar"
          ? "إلغاء النشر وإعادته لمسودة"
          : "Unpublish and return to draft";
    if (!window.confirm(`${label}?`)) return;
    setError("");
    setMessage("");
    const result = await setContentStatus(entityType, entityId, targetStatus);
    if (result.error) {
      setError(result.error.message);
    } else {
      setMessage(
        targetStatus === "archived"
          ? language === "ar"
            ? "تمت أرشفة المحتوى."
            : "Content archived."
          : language === "ar"
            ? "تم إلغاء النشر وإعادة المحتوى لمسودة."
            : "Content unpublished and returned to draft.",
      );
    }
    await loadStories();
  }

  async function createDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug.trim())) {
      setError(
        language === "ar"
          ? "استخدم معرّفًا لاتينيًا صغيرًا مع شرطات بين الكلمات."
          : "Use a lowercase, hyphen-separated slug.",
      );
      return;
    }

    setSavingDraft(true);
    const input = {
      slug,
      ageGroup,
      primaryLanguage,
      titleAr,
      bodyAr,
      titleEn,
      bodyEn,
      categoryId: categoryId || null,
      sourceReferences: sourceText
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean),
    };
    let savedId = editingId;
    let saveError: { message: string } | null = null;
    if (editingId) {
      const result =
        contentType === "story"
          ? await updateStoryDraft(editingId, input)
          : await updateLessonDraft(editingId, input);
      saveError = result.error;
    } else {
      const result =
        contentType === "story" ? await createStoryDraft(input) : await createLessonDraft(input);
      savedId = result.id;
      saveError = result.error;
    }
    if (saveError) {
      setError(saveError.message);
    } else if (savedId) {
      const { error: categoryError } = await setContentCategory(
        contentType,
        savedId,
        input.categoryId,
      );
      if (categoryError) {
        setError(
          language === "ar"
            ? `تم حفظ المسودة، لكن تعذر تحديث الفئة: ${categoryError.message}`
            : `Draft saved, but the category could not be updated: ${categoryError.message}`,
        );
        await loadStories();
        setSavingDraft(false);
        return;
      }
      setEditingId(null);
      setCategoryId("");
      setSlug("");
      setTitleAr("");
      setBodyAr("");
      setTitleEn("");
      setBodyEn("");
      setSourceText("");
      setMessage(language === "ar" ? "تم حفظ المسودة." : "Draft saved.");
      await loadStories();
    } else {
      setError(
        language === "ar"
          ? "لم يُرجع الخادم معرّف المسودة."
          : "The server did not return a draft ID.",
      );
      await loadStories();
    }
    setSavingDraft(false);
  }

  function editStory(story: StoryRecord) {
    const arabic = story.story_translations?.find((translation) => translation.language === "ar");
    const english = story.story_translations?.find((translation) => translation.language === "en");
    setContentType("story");
    setEditingId(story.id);
    setCategoryId(story.category_id ?? "");
    setSlug(story.slug);
    setAgeGroup(story.age_group);
    setPrimaryLanguage(story.primary_language);
    setTitleAr(arabic?.title ?? "");
    setBodyAr(arabic?.body ?? "");
    setTitleEn(english?.title ?? "");
    setBodyEn(english?.body ?? "");
    setSourceText(
      story.source_references
        .map((source) => (typeof source === "string" ? source : JSON.stringify(source)))
        .join("\n"),
    );
  }

  function editLesson(lesson: LessonRecord) {
    const arabic = lesson.lesson_translations?.find((translation) => translation.language === "ar");
    const english = lesson.lesson_translations?.find(
      (translation) => translation.language === "en",
    );
    setContentType("lesson");
    setEditingId(lesson.id);
    setCategoryId(lesson.category_id ?? "");
    setSlug(lesson.slug);
    setAgeGroup(lesson.age_group);
    setPrimaryLanguage(lesson.primary_language);
    setTitleAr(arabic?.title ?? "");
    setBodyAr(arabic?.body ?? "");
    setTitleEn(english?.title ?? "");
    setBodyEn(english?.body ?? "");
    setSourceText(
      lesson.source_references
        .map((source) => (typeof source === "string" ? source : JSON.stringify(source)))
        .join("\n"),
    );
  }

  function cancelEditing() {
    setEditingId(null);
    setCategoryId("");
    setSlug("");
    setTitleAr("");
    setBodyAr("");
    setTitleEn("");
    setBodyEn("");
    setSourceText("");
  }

  async function uploadIllustration(event: ChangeEvent<HTMLInputElement>) {
    setError("");
    setMessage("");
    const file = event.target.files?.[0];
    if (!file) return;
    if (!selectedStory) {
      setError(language === "ar" ? "اختر قصة أولًا." : "Select a story first.");
      return;
    }
    if (!user) {
      setError(language === "ar" ? "يجب تسجيل الدخول." : "Sign in is required.");
      return;
    }
    const uploaded = await uploadContentMedia(
      "noor-public-content",
      `stories/${selectedStory}`,
      file,
      true,
    );
    if (uploaded.error) {
      setError(uploaded.error.message);
      return;
    }
    const asset = await recordContentAsset({
      entityType: "story",
      entityId: selectedStory,
      bucketId: "noor-public-content",
      objectPath: uploaded.data.path,
      assetType: "illustration",
      mimeType: uploaded.data.mimeType,
      sizeBytes: uploaded.data.sizeBytes,
      createdBy: user.id,
    });
    if (asset.error) {
      const cleanup = await deleteContentMedia("noor-public-content", uploaded.data.path);
      setError(
        cleanup.error
          ? `${asset.error.message} ${language === "ar" ? "وفشل حذف الملف المؤقت:" : "Temporary file cleanup also failed:"} ${cleanup.error.message}`
          : asset.error.message,
      );
      return;
    }
    setMessage(
      language === "ar" ? "تم رفع الصورة وتسجيلها." : "Illustration uploaded and recorded.",
    );
  }

  const totalPages = Math.max(1, Math.ceil(Math.max(storyTotal, lessonTotal) / PAGE_SIZE));

  if (role !== "super_admin" && role !== "content_editor") {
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

  return (
    <div className="page admin-content-page">
      <section className="page-heading">
        <div>
          <span className="eyebrow">
            {language === "ar" ? "إدارة المحتوى" : "Content management"}
          </span>
          <h1>{language === "ar" ? "مراجعة ونشر المحتوى" : "Review and publish content"}</h1>
          <p>
            {language === "ar"
              ? "لا يُنشر المحتوى الديني إلا بعد مراجعة مستقلة والتحقق من مراجعه."
              : "Religious content requires independent review and human source verification before publication."}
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

      <form className="profile-card admin-edit-form" onSubmit={(event) => void createDraft(event)}>
        <h2>
          {editingId
            ? language === "ar"
              ? "تعديل المسودة"
              : "Edit draft"
            : language === "ar"
              ? "إنشاء مسودة ثنائية اللغة"
              : "Create a bilingual draft"}
        </h2>
        <label className="name-field">
          <span>{language === "ar" ? "نوع المحتوى" : "Content type"}</span>
          <select
            value={contentType}
            disabled={Boolean(editingId)}
            onChange={(event) => {
              const value = event.target.value;
              if (value === "story" || value === "lesson") setContentType(value);
            }}
          >
            <option value="story">{language === "ar" ? "قصة" : "Story"}</option>
            <option value="lesson">{language === "ar" ? "درس" : "Lesson"}</option>
          </select>
        </label>
        <label className="name-field">
          <span>{language === "ar" ? "المعرّف" : "Slug"}</span>
          <input
            value={slug}
            onChange={(event) => setSlug(event.target.value)}
            required
            maxLength={100}
          />
        </label>
        <label className="name-field">
          <span>{language === "ar" ? "الفئة العمرية" : "Age group"}</span>
          <select
            value={ageGroup}
            onChange={(event) => {
              if (isAgeGroup(event.target.value)) setAgeGroup(event.target.value);
            }}
          >
            <option value="children">{language === "ar" ? "أطفال" : "Children"}</option>
            <option value="teen">{language === "ar" ? "يافعون" : "Teen"}</option>
            <option value="adult">{language === "ar" ? "بالغون" : "Adult"}</option>
            <option value="all">{language === "ar" ? "الجميع" : "All ages"}</option>
          </select>
        </label>
        <label className="name-field">
          <span>{language === "ar" ? "الفئة" : "Category"}</span>
          <select value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
            <option value="">{language === "ar" ? "بدون فئة" : "No category"}</option>
            {categories
              .filter((category) => category.active || category.id === categoryId)
              .map((category) => (
                <option key={category.id} value={category.id}>
                  {language === "ar" ? category.name_ar : category.name_en || category.name_ar}
                </option>
              ))}
          </select>
        </label>
        <label className="name-field">
          <span>{language === "ar" ? "اللغة الأساسية" : "Primary language"}</span>
          <select
            value={primaryLanguage}
            onChange={(event) => {
              const value = event.target.value;
              if (value === "ar" || value === "en") setPrimaryLanguage(value);
            }}
          >
            <option value="ar">العربية</option>
            <option value="en">English</option>
          </select>
        </label>
        <label className="name-field">
          <span>{language === "ar" ? "العنوان بالعربية" : "Arabic title"}</span>
          <input
            dir="rtl"
            value={titleAr}
            onChange={(event) => setTitleAr(event.target.value)}
            required
            maxLength={200}
          />
        </label>
        <label className="name-field">
          <span>{language === "ar" ? "النص بالعربية" : "Arabic content"}</span>
          <textarea
            dir="rtl"
            value={bodyAr}
            onChange={(event) => setBodyAr(event.target.value)}
            required
            rows={5}
          />
        </label>
        <label className="name-field">
          <span>{language === "ar" ? "العنوان بالإنجليزية" : "English title"}</span>
          <input
            dir="ltr"
            value={titleEn}
            onChange={(event) => setTitleEn(event.target.value)}
            required
            maxLength={200}
          />
        </label>
        <label className="name-field">
          <span>{language === "ar" ? "النص بالإنجليزية" : "English content"}</span>
          <textarea
            dir="ltr"
            value={bodyEn}
            onChange={(event) => setBodyEn(event.target.value)}
            required
            rows={5}
          />
        </label>
        <label className="name-field">
          <span>
            {language === "ar"
              ? "المراجع (مرجع واحد في كل سطر)"
              : "Source references (one per line)"}
          </span>
          <textarea
            value={sourceText}
            onChange={(event) => setSourceText(event.target.value)}
            rows={3}
          />
        </label>
        <button className="button button--green" type="submit" disabled={savingDraft}>
          {savingDraft
            ? language === "ar"
              ? "جارٍ الحفظ..."
              : "Saving..."
            : editingId
              ? language === "ar"
                ? "حفظ التعديلات"
                : "Save changes"
              : language === "ar"
                ? "حفظ كمسودة"
                : "Save as draft"}
        </button>
        {editingId && (
          <button className="button button--outline" type="button" onClick={cancelEditing}>
            {language === "ar" ? "إلغاء التعديل" : "Cancel editing"}
          </button>
        )}
      </form>

      <section className="profile-card">
        <h2>{language === "ar" ? "صورة توضيحية" : "Illustration"}</h2>
        <label className="name-field">
          <span>{language === "ar" ? "القصة" : "Story"}</span>
          <select value={selectedStory} onChange={(event) => setSelectedStory(event.target.value)}>
            <option value="">{language === "ar" ? "اختر قصة" : "Select story"}</option>
            {stories.map((story) => (
              <option key={story.id} value={story.id}>
                {story.slug} · {statusLabel(story.publishing_status, language)}
              </option>
            ))}
          </select>
        </label>
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={(event) => void uploadIllustration(event)}
        />
      </section>

      <form
        className="admin-toolbar"
        onSubmit={(event) => {
          event.preventDefault();
          setPage(1);
          setSearch(searchText.trim().slice(0, 100));
        }}
      >
        <label className="name-field">
          <span>{language === "ar" ? "بحث بالمعرّف" : "Search by slug"}</span>
          <input
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
            maxLength={100}
          />
        </label>
        <label className="name-field">
          <span>{language === "ar" ? "حالة النشر" : "Publishing status"}</span>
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
            <option value="all">{language === "ar" ? "كل الحالات" : "All statuses"}</option>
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
      ) : (
        <>
          <section>
            <h2>{language === "ar" ? "القصص" : "Stories"}</h2>
            {stories.length === 0 ? (
              <div className="empty-panel">
                {language === "ar" ? "لا توجد قصص للمراجعة." : "No stories need review."}
              </div>
            ) : (
              <div className="story-grid">
                {stories.map((story) => (
                  <article className="story-card" key={story.id}>
                    <div className="story-card-title">
                      <small>{story.age_group}</small>
                      <strong>{story.slug}</strong>
                      <span className="demo-pill">
                        {statusLabel(story.publishing_status, language)}
                      </span>
                    </div>
                    {story.story_translations?.map((translation) => (
                      <div
                        key={translation.language}
                        dir={translation.language === "ar" ? "rtl" : "ltr"}
                      >
                        <small>{translation.language.toUpperCase()}</small>
                        <h3>{translation.title}</h3>
                        {translation.summary && <p>{translation.summary}</p>}
                        {translation.body && <p>{translation.body}</p>}
                        {translation.lesson && <p>{translation.lesson}</p>}
                      </div>
                    ))}
                    <details>
                      <summary>{language === "ar" ? "المصادر" : "Source references"}</summary>
                      {story.source_references.map((source, index) => (
                        <pre key={index}>
                          {typeof source === "string" ? source : JSON.stringify(source, null, 2)}
                        </pre>
                      ))}
                    </details>
                    {story.source_references?.length === 0 && (
                      <p role="status">
                        {language === "ar"
                          ? "المراجع مطلوبة قبل النشر."
                          : "Source references are required before publication."}
                      </p>
                    )}
                    {story.publishing_status === "draft" && (
                      <button
                        className="button button--outline"
                        type="button"
                        onClick={() => editStory(story)}
                      >
                        {language === "ar" ? "تعديل" : "Edit"}
                      </button>
                    )}
                    {story.publishing_status === "review" && (
                      <button
                        className="button button--outline"
                        type="button"
                        onClick={() => editStory(story)}
                      >
                        {language === "ar" ? "تعديل المراجعة" : "Edit and reset review"}
                      </button>
                    )}
                    {story.publishing_status === "draft" && (
                      <button
                        className="button button--outline"
                        type="button"
                        onClick={() => void submitForReview(story.id)}
                      >
                        {language === "ar" ? "إرسال للمراجعة" : "Submit for review"}
                      </button>
                    )}
                    {story.publishing_status === "review" &&
                      (story.contributor_id === user?.id ? (
                        <p role="status">
                          {language === "ar"
                            ? "يلزم محرر آخر لإتمام المراجعة."
                            : "A different editor must complete this review."}
                        </p>
                      ) : (
                        <button
                          className="button button--green"
                          type="button"
                          onClick={() => void publish(story.id)}
                        >
                          {language === "ar" ? "نشر بعد المراجعة" : "Publish after review"}
                        </button>
                      ))}
                    {story.publishing_status === "published" && (
                      <button
                        className="button button--outline"
                        type="button"
                        onClick={() => void changeContentStatus("story", story.id, "draft")}
                      >
                        {language === "ar" ? "إلغاء النشر" : "Unpublish"}
                      </button>
                    )}
                    {story.publishing_status === "archived" ? (
                      <button
                        className="button button--outline"
                        type="button"
                        onClick={() => void changeContentStatus("story", story.id, "draft")}
                      >
                        {language === "ar" ? "استعادة كمسودة" : "Restore as draft"}
                      </button>
                    ) : (
                      <button
                        className="button button--outline"
                        type="button"
                        onClick={() => void changeContentStatus("story", story.id, "archived")}
                      >
                        {language === "ar" ? "أرشفة" : "Archive"}
                      </button>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>

          <section>
            <h2>{language === "ar" ? "الدروس" : "Lessons"}</h2>
            {lessons.length === 0 ? (
              <div className="empty-panel">
                {language === "ar" ? "لا توجد دروس للمراجعة." : "No lessons need review."}
              </div>
            ) : (
              <div className="story-grid">
                {lessons.map((lesson) => (
                  <article className="story-card" key={lesson.id}>
                    <div className="story-card-title">
                      <small>{lesson.age_group}</small>
                      <strong>{lesson.slug}</strong>
                      <span className="demo-pill">
                        {statusLabel(lesson.publishing_status, language)}
                      </span>
                    </div>
                    {lesson.lesson_translations?.map((translation) => (
                      <div
                        key={translation.language}
                        dir={translation.language === "ar" ? "rtl" : "ltr"}
                      >
                        <small>{translation.language.toUpperCase()}</small>
                        <h3>{translation.title}</h3>
                        {translation.summary && <p>{translation.summary}</p>}
                        {translation.body && <p>{translation.body}</p>}
                      </div>
                    ))}
                    <details>
                      <summary>{language === "ar" ? "المصادر" : "Source references"}</summary>
                      {lesson.source_references.map((source, index) => (
                        <pre key={index}>
                          {typeof source === "string" ? source : JSON.stringify(source, null, 2)}
                        </pre>
                      ))}
                    </details>
                    {lesson.source_references?.length === 0 && (
                      <p role="status">
                        {language === "ar"
                          ? "المراجع مطلوبة قبل النشر."
                          : "Source references are required before publication."}
                      </p>
                    )}
                    {lesson.publishing_status === "draft" && (
                      <button
                        className="button button--outline"
                        type="button"
                        onClick={() => editLesson(lesson)}
                      >
                        {language === "ar" ? "تعديل" : "Edit"}
                      </button>
                    )}
                    {lesson.publishing_status === "review" && (
                      <button
                        className="button button--outline"
                        type="button"
                        onClick={() => editLesson(lesson)}
                      >
                        {language === "ar" ? "تعديل المراجعة" : "Edit and reset review"}
                      </button>
                    )}
                    {lesson.publishing_status === "draft" && (
                      <button
                        className="button button--outline"
                        type="button"
                        onClick={() => void submitLesson(lesson.id)}
                      >
                        {language === "ar" ? "إرسال للمراجعة" : "Submit for review"}
                      </button>
                    )}
                    {lesson.publishing_status === "review" &&
                      (lesson.contributor_id === user?.id ? (
                        <p role="status">
                          {language === "ar"
                            ? "يلزم محرر آخر لإتمام المراجعة."
                            : "A different editor must complete this review."}
                        </p>
                      ) : (
                        <button
                          className="button button--green"
                          type="button"
                          onClick={() => void publishLessonContent(lesson.id)}
                        >
                          {language === "ar" ? "نشر بعد المراجعة" : "Publish after review"}
                        </button>
                      ))}
                    {lesson.publishing_status === "published" && (
                      <button
                        className="button button--outline"
                        type="button"
                        onClick={() => void changeContentStatus("lesson", lesson.id, "draft")}
                      >
                        {language === "ar" ? "إلغاء النشر" : "Unpublish"}
                      </button>
                    )}
                    {lesson.publishing_status === "archived" ? (
                      <button
                        className="button button--outline"
                        type="button"
                        onClick={() => void changeContentStatus("lesson", lesson.id, "draft")}
                      >
                        {language === "ar" ? "استعادة كمسودة" : "Restore as draft"}
                      </button>
                    ) : (
                      <button
                        className="button button--outline"
                        type="button"
                        onClick={() => void changeContentStatus("lesson", lesson.id, "archived")}
                      >
                        {language === "ar" ? "أرشفة" : "Archive"}
                      </button>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      )}
      {!loading && totalPages > 1 && (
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
              ? `صفحة ${page} من ${totalPages} · ${storyTotal} قصة · ${lessonTotal} درس`
              : `Page ${page} of ${totalPages} · ${storyTotal} stories · ${lessonTotal} lessons`}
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
      )}
    </div>
  );
}
