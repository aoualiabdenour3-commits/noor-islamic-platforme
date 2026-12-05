import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return (
    <section className="not-found-page" lang="ar" dir="rtl">
      <span className="eyebrow">٤٠٤ · الصفحة غير موجودة</span>
      <h1>يبدو أن هذه الصفحة غير متاحة.</h1>
      <p>يمكنك العودة إلى لوحة نور أو زيارة الصفحة الرئيسية.</p>
      <div className="not-found-actions">
        <Link className="button button--green" to="/dashboard">
          العودة إلى لوحة نور
        </Link>
        <Link className="button button--outline" to="/">
          الصفحة الرئيسية
        </Link>
      </div>
    </section>
  );
}
