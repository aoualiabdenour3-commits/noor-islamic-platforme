import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { NavLink, Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../i18n/LanguageContext";
import { requireSupabase } from "../lib/supabase";

export type AdminRole = "super_admin" | "content_editor" | "moderator";

const AdminRoleContext = createContext<AdminRole | null>(null);

export function useAdminRole() {
  return useContext(AdminRoleContext);
}

function AdminNavigation({ role }: { role: AdminRole }) {
  const { language } = useLanguage();
  const location = useLocation();
  const links = [
    { path: "/admin", label: language === "ar" ? "نظرة عامة" : "Overview", exact: true },
    ...(role === "super_admin" || role === "content_editor"
      ? [
          {
            path: "/admin/content",
            label: language === "ar" ? "المحتوى" : "Content",
          },
          {
            path: "/admin/categories",
            label: language === "ar" ? "الفئات" : "Categories",
          },
          {
            path: "/admin/activities",
            label: language === "ar" ? "الأنشطة" : "Activities",
          },
          {
            path: "/admin/quran",
            label: language === "ar" ? "بيانات القرآن" : "Quran metadata",
          },
        ]
      : []),
    ...(role === "super_admin"
      ? [{ path: "/admin/users", label: language === "ar" ? "المستخدمون" : "Users" }, { path: "/admin/feedback", label: language === "ar" ? "الملاحظات" : "Feedback" }, { path: "/admin/usage", label: language === "ar" ? "الاستخدام" : "Usage" }]
      : []),
    { path: "/admin/logs", label: language === "ar" ? "سجل النشاط" : "Activity log" },
  ];

  return (
    <nav
      className="admin-navigation"
      aria-label={language === "ar" ? "إدارة نور" : "NOOR administration"}
    >
      {links.map(({ path, label, exact }) => (
        <NavLink
          key={path}
          to={path}
          end={exact}
          aria-current={location.pathname === path ? "page" : undefined}
          className={({ isActive }) => `admin-navigation-link${isActive ? " active" : ""}`}
        >
          {label}
        </NavLink>
      ))}
    </nav>
  );
}

export default function AdminRoute({ children }: { children: ReactNode }) {
  const { loading, user } = useAuth();
  const { language } = useLanguage();
  const [checking, setChecking] = useState(true);
  const [role, setRole] = useState<AdminRole | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (loading) return;
    if (!user) {
      setRole(null);
      setChecking(false);
      return;
    }

    let active = true;
    setChecking(true);
    setError("");
    void (async () => {
      try {
        const { data, error: roleError } = await requireSupabase()
          .from("app_admin_roles")
          .select("role")
          .eq("user_id", user.id)
          .maybeSingle();
        if (roleError) throw roleError;
        if (!active) return;
        const nextRole =
          data?.role === "super_admin" ||
          data?.role === "content_editor" ||
          data?.role === "moderator"
            ? data.role
            : null;
        setRole(nextRole);
      } catch {
        if (active) {
          setError(
            language === "ar"
              ? "تعذر التحقق من صلاحيات الإدارة."
              : "Could not verify administrator permissions.",
          );
        }
      } finally {
        if (active) setChecking(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [language, loading, user]);

  if (loading || checking) {
    return (
      <div className="loading-panel">
        <div className="spinner" />
      </div>
    );
  }
  if (!user) return <Navigate to="/auth" replace />;
  if (error)
    return (
      <div className="empty-panel" role="alert">
        {error}
      </div>
    );
  if (!role) return <Navigate to="/dashboard" replace />;

  return (
    <AdminRoleContext.Provider value={role}>
      <AdminNavigation role={role} />
      {children}
    </AdminRoleContext.Provider>
  );
}
