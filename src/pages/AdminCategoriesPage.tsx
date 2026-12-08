import { useEffect, useState, type FormEvent } from "react";
import { useAdminRole } from "../components/AdminRoute";
import { useLanguage } from "../i18n/LanguageContext";
import { requireSupabase } from "../lib/supabase";

type Category = {
  id: string;
  slug: string;
  name_ar: string;
  name_en: string | null;
  sort_order: number;
  active: boolean;
};

const PAGE_SIZE = 20;
const EDITOR_ROLES = new Set(["super_admin", "content_editor"]);

export default function AdminCategoriesPage() {
  const { language } = useLanguage();
  const role = useAdminRole();
  const [categories, setCategories] = useState<Category[]>([]);
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [slug, setSlug] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [sortOrder, setSortOrder] = useState("0");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    if (!EDITOR_ROLES.has(role ?? "")) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    void (async () => {
      try {
        let query = requireSupabase()
          .from("content_categories")
          .select("id,slug,name_ar,name_en,sort_order,active", { count: "exact" })
          .order("sort_order", { ascending: true })
          .order("name_ar", { ascending: true });
        if (search) query = query.ilike("slug", `%${search}%`);
        const {
          data,
          count,
          error: resultError,
        } = await query.range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
        if (resultError) throw resultError;
        if (active) {
          setCategories(data ?? []);
          setTotal(count ?? 0);
          setError("");
        }
      } catch {
        if (active)
          setError(language === "ar" ? "تعذر تحميل الفئات." : "Could not load categories.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [language, page, reload, role, search]);

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setSearch(searchText.trim().slice(0, 100));
  }

  async function saveCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    const parsedOrder = Number(sortOrder);
    if (!Number.isInteger(parsedOrder) || parsedOrder < 0 || parsedOrder > 10000) {
      setSaving(false);
      setError(
        language === "ar" ? "ترتيب الفئة غير صالح." : "Sort order must be a non-negative integer.",
      );
      return;
    }
    try {
      const supabase = requireSupabase();
      const values = {
        slug: slug.trim().toLowerCase(),
        name_ar: nameAr.trim(),
        name_en: nameEn.trim() || null,
        sort_order: parsedOrder,
      };
      const result = editingId
        ? await supabase.from("content_categories").update(values).eq("id", editingId)
        : await supabase.from("content_categories").insert(values);
      if (result.error) throw result.error;
      setMessage(language === "ar" ? "تم حفظ الفئة." : "Category saved.");
      cancelEdit();
      setReload((value) => value + 1);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : String(saveError));
    } finally {
      setSaving(false);
    }
  }

  function editCategory(category: Category) {
    setEditingId(category.id);
    setSlug(category.slug);
    setNameAr(category.name_ar);
    setNameEn(category.name_en ?? "");
    setSortOrder(String(category.sort_order));
  }

  function cancelEdit() {
    setEditingId(null);
    setSlug("");
    setNameAr("");
    setNameEn("");
    setSortOrder("0");
  }

  async function toggleActive(category: Category) {
    const nextActive = !category.active;
    const confirmed = window.confirm(
      language === "ar"
        ? `${nextActive ? "تفعيل" : "إيقاف"} الفئة ${category.name_ar}؟`
        : `${nextActive ? "Activate" : "Deactivate"} ${category.name_en || category.slug}?`,
    );
    if (!confirmed) return;
    try {
      const { error: updateError } = await requireSupabase()
        .from("content_categories")
        .update({ active: nextActive })
        .eq("id", category.id);
      if (updateError) throw updateError;
      setError("");
      setMessage(language === "ar" ? "تم تحديث الفئة." : "Category updated.");
      setReload((value) => value + 1);
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : String(updateError));
    }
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

  return (
    <div className="page">
      <section className="page-heading">
        <div>
          <span className="eyebrow">
            {language === "ar" ? "تصنيف المحتوى" : "Content taxonomy"}
          </span>
          <h1>{language === "ar" ? "الفئات" : "Categories"}</h1>
          <p>
            {language === "ar"
              ? "إيقاف الفئة يخفيها عن الزوار دون حذف المحتوى المرتبط."
              : "Deactivating a category hides it from visitors without deleting linked content."}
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

      <form className="profile-card admin-edit-form" onSubmit={(event) => void saveCategory(event)}>
        <h2>
          {editingId
            ? language === "ar"
              ? "تعديل الفئة"
              : "Edit category"
            : language === "ar"
              ? "إضافة فئة"
              : "Add category"}
        </h2>
        <label className="name-field">
          <span>{language === "ar" ? "المعرّف" : "Slug"}</span>
          <input
            value={slug}
            onChange={(event) => setSlug(event.target.value)}
            required
            maxLength={100}
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
          />
        </label>
        <label className="name-field">
          <span>{language === "ar" ? "الاسم بالعربية" : "Arabic name"}</span>
          <input
            dir="rtl"
            value={nameAr}
            onChange={(event) => setNameAr(event.target.value)}
            required
            maxLength={120}
          />
        </label>
        <label className="name-field">
          <span>{language === "ar" ? "الاسم بالإنجليزية" : "English name"}</span>
          <input
            dir="ltr"
            value={nameEn}
            onChange={(event) => setNameEn(event.target.value)}
            maxLength={120}
          />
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
        <button className="button button--green" type="submit" disabled={saving}>
          {saving
            ? language === "ar"
              ? "جارٍ الحفظ..."
              : "Saving..."
            : language === "ar"
              ? "حفظ"
              : "Save"}
        </button>
        {editingId && (
          <button className="button button--outline" type="button" onClick={cancelEdit}>
            {language === "ar" ? "إلغاء" : "Cancel"}
          </button>
        )}
      </form>

      <form className="admin-toolbar" onSubmit={submitSearch}>
        <label className="name-field">
          <span>{language === "ar" ? "بحث بالمعرّف" : "Search by slug"}</span>
          <input
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
            maxLength={100}
          />
        </label>
        <button className="button button--outline" type="submit">
          {language === "ar" ? "بحث" : "Search"}
        </button>
      </form>

      {loading ? (
        <div className="loading-panel">
          <div className="spinner" />
        </div>
      ) : categories.length === 0 ? (
        <div className="empty-panel">
          {language === "ar" ? "لا توجد فئات." : "No categories found."}
        </div>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>{language === "ar" ? "الفئة" : "Category"}</th>
                <th>{language === "ar" ? "الترتيب" : "Order"}</th>
                <th>{language === "ar" ? "الحالة" : "Status"}</th>
                <th>{language === "ar" ? "الإجراءات" : "Actions"}</th>
              </tr>
            </thead>
            <tbody>
              {categories.map((category) => (
                <tr key={category.id}>
                  <td>
                    <strong>{category.name_ar}</strong>
                    <span>{category.name_en || category.slug}</span>
                  </td>
                  <td>{category.sort_order}</td>
                  <td>
                    {category.active
                      ? language === "ar"
                        ? "نشطة"
                        : "Active"
                      : language === "ar"
                        ? "متوقفة"
                        : "Inactive"}
                  </td>
                  <td>
                    <div className="admin-row-actions">
                      <button
                        className="button button--outline"
                        type="button"
                        onClick={() => editCategory(category)}
                      >
                        {language === "ar" ? "تعديل" : "Edit"}
                      </button>
                      <button
                        className="button button--outline"
                        type="button"
                        onClick={() => void toggleActive(category)}
                      >
                        {category.active
                          ? language === "ar"
                            ? "إيقاف"
                            : "Deactivate"
                          : language === "ar"
                            ? "تفعيل"
                            : "Activate"}
                      </button>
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
                ? `صفحة ${page} من ${totalPages}`
                : `Page ${page} of ${totalPages}`}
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
