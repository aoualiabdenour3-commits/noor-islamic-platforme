import { useEffect, useState } from "react";
import { useLanguage } from "../i18n/LanguageContext";
import { requireSupabase } from "../lib/supabase";
type Feedback = { id: string; rating: number; note: string; created_at: string };
export default function AdminFeedbackPage() {
  const { language } = useLanguage(); const [items, setItems] = useState<Feedback[]>([]); const [error, setError] = useState("");
  useEffect(() => { void requireSupabase().rpc("admin_list_profile_feedback", { p_page: 1, p_page_size: 100 }).then(({ data, error: resultError }) => { if (resultError) setError(language === "ar" ? "تعذر تحميل الملاحظات." : "Could not load feedback."); else setItems((data?.items ?? []) as Feedback[]); }); }, [language]);
  return <div className="page"><section className="page-heading"><div><span className="eyebrow">{language === "ar" ? "ملاحظات المستخدمين" : "USER FEEDBACK"}</span><h1>{language === "ar" ? "التقييمات والملاحظات" : "Ratings and feedback"}</h1><p>{language === "ar" ? "ملاحظات مجهولة تساعد على تحسين نور." : "Anonymous feedback to help improve Noor."}</p></div></section>{error && <p className="auth-message auth-error">{error}</p>}<div className="feedback-admin-list">{items.length === 0 ? <div className="empty-panel">{language === "ar" ? "لا توجد ملاحظات بعد." : "No feedback yet."}</div> : items.map((item) => <article className="feedback-admin-card" key={item.id}><strong>{"★".repeat(item.rating)}{"☆".repeat(5-item.rating)}</strong><time>{new Date(item.created_at).toLocaleString(language)}</time>{item.note && <p>{item.note}</p>}</article>)}</div></div>;
}
