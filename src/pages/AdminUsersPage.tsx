import { useEffect, useState, type FormEvent } from "react";
import { useAdminRole } from "../components/AdminRoute";
import { useLanguage } from "../i18n/LanguageContext";
import { requireSupabase } from "../lib/supabase";

type AdminUser = {
  user_id: string;
  email: string | null;
  display_name: string | null;
  created_at: string;
  last_sign_in_at: string | null;
  email_confirmed_at: string | null;
  banned_until: string | null;
};

type UserStatus = "all" | "active" | "suspended" | "unconfirmed";
const PAGE_SIZE = 25;

function isSuspended(user: AdminUser) {
  return Boolean(user.banned_until && new Date(user.banned_until).getTime() > Date.now());
}

export default function AdminUsersPage() {
  const { language } = useLanguage();
  const role = useAdminRole();
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<UserStatus>("all");
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [workingId, setWorkingId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    if (role !== "super_admin") {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setError("");
    void (async () => {
      try {
        const { data, error: resultError } = await requireSupabase().rpc("admin_list_users", {
          p_search: search || null,
          p_status: status,
          p_page: page,
          p_page_size: PAGE_SIZE,
        });
        if (resultError) throw resultError;
        const result = data as { total: number; users: AdminUser[] };
        if (active) {
          setUsers(result.users ?? []);
          setTotal(result.total ?? 0);
        }
      } catch {
        if (active) {
          setError(language === "ar" ? "تعذر تحميل قائمة المستخدمين." : "Could not load users.");
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [language, page, reload, role, search, status]);

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setSearch(searchText.trim().slice(0, 100));
  }

  async function changeSuspension(user: AdminUser, action: "suspend" | "restore") {
    const text =
      language === "ar"
        ? action === "suspend"
          ? `هل تريد تعليق حساب ${user.email ?? user.user_id}؟`
          : `هل تريد استعادة حساب ${user.email ?? user.user_id}؟`
        : action === "suspend"
          ? `Suspend ${user.email ?? user.user_id}?`
          : `Restore ${user.email ?? user.user_id}?`;
    if (!window.confirm(text)) return;

    setWorkingId(user.user_id);
    setError("");
    setMessage("");
    try {
      const { error: invokeError } = await requireSupabase().functions.invoke("admin-users", {
        body: { action, userId: user.user_id },
      });
      if (invokeError) throw invokeError;
      setMessage(
        language === "ar"
          ? action === "suspend"
            ? "تم تعليق الحساب."
            : "تمت استعادة الحساب."
          : action === "suspend"
            ? "Account suspended."
            : "Account restored.",
      );
      setReload((value) => value + 1);
    } catch (actionError) {
      setError(
        actionError instanceof Error
          ? actionError.message
          : language === "ar"
            ? "تعذر تحديث الحساب."
            : "Could not update the account.",
      );
    } finally {
      setWorkingId("");
    }
  }

  if (role !== "super_admin") {
    return (
      <div className="page">
        <p className="auth-message auth-error" role="alert">
          {language === "ar"
            ? "هذه الصفحة مخصصة للمشرف الأعلى."
            : "This page is restricted to super administrators."}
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
            {language === "ar" ? "إدارة الحسابات" : "Account management"}
          </span>
          <h1>{language === "ar" ? "المستخدمون" : "Users"}</h1>
          <p>
            {language === "ar"
              ? "تُعرض أقل معلومات لازمة. لا يمكن تغيير أدوار الإدارة من هذه الصفحة."
              : "Only necessary account details are shown. Administrator roles cannot be changed here."}
          </p>
        </div>
      </section>

      <form className="admin-toolbar" onSubmit={submitSearch}>
        <label className="name-field">
          <span>{language === "ar" ? "بحث بالبريد أو الاسم" : "Search email or name"}</span>
          <input
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
            maxLength={100}
          />
        </label>
        <label className="name-field">
          <span>{language === "ar" ? "حالة الحساب" : "Account status"}</span>
          <select
            value={status}
            onChange={(event) => {
              const next = event.target.value;
              if (
                next === "all" ||
                next === "active" ||
                next === "suspended" ||
                next === "unconfirmed"
              ) {
                setStatus(next);
                setPage(1);
              }
            }}
          >
            <option value="all">{language === "ar" ? "الكل" : "All"}</option>
            <option value="active">{language === "ar" ? "نشط" : "Available"}</option>
            <option value="suspended">{language === "ar" ? "معلّق" : "Suspended"}</option>
            <option value="unconfirmed">
              {language === "ar" ? "غير موثّق البريد" : "Email unverified"}
            </option>
          </select>
        </label>
        <button className="button button--green" type="submit">
          {language === "ar" ? "بحث" : "Search"}
        </button>
      </form>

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
      {loading ? (
        <div className="loading-panel">
          <div className="spinner" />
        </div>
      ) : users.length === 0 ? (
        <div className="empty-panel">
          {language === "ar" ? "لا توجد حسابات مطابقة." : "No matching accounts."}
        </div>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>{language === "ar" ? "الحساب" : "Account"}</th>
                <th>{language === "ar" ? "تاريخ الإنشاء" : "Created"}</th>
                <th>{language === "ar" ? "آخر تسجيل دخول" : "Last sign in"}</th>
                <th>{language === "ar" ? "الحالة" : "Status"}</th>
                <th>{language === "ar" ? "إجراء" : "Action"}</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => {
                const suspended = isSuspended(user);
                return (
                  <tr key={user.user_id}>
                    <td>
                      <strong>
                        {user.display_name || (language === "ar" ? "بدون اسم" : "No display name")}
                      </strong>
                      <span>{user.email || user.user_id}</span>
                    </td>
                    <td>{new Date(user.created_at).toLocaleDateString(language)}</td>
                    <td>
                      {user.last_sign_in_at
                        ? new Date(user.last_sign_in_at).toLocaleDateString(language)
                        : "—"}
                    </td>
                    <td>
                      {suspended
                        ? language === "ar"
                          ? "معلّق"
                          : "Suspended"
                        : !user.email_confirmed_at
                          ? language === "ar"
                            ? "بريد غير موثّق"
                            : "Email unverified"
                          : language === "ar"
                            ? "متاح"
                            : "Available"}
                    </td>
                    <td>
                      <button
                        className={suspended ? "button button--outline" : "button button--green"}
                        type="button"
                        disabled={workingId === user.user_id}
                        onClick={() =>
                          void changeSuspension(user, suspended ? "restore" : "suspend")
                        }
                      >
                        {workingId === user.user_id
                          ? language === "ar"
                            ? "جارٍ التحديث..."
                            : "Updating..."
                          : suspended
                            ? language === "ar"
                              ? "استعادة"
                              : "Restore"
                            : language === "ar"
                              ? "تعليق"
                              : "Suspend"}
                      </button>
                    </td>
                  </tr>
                );
              })}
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
                ? `صفحة ${page} من ${totalPages} · ${total} حساب`
                : `Page ${page} of ${totalPages} · ${total} accounts`}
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
