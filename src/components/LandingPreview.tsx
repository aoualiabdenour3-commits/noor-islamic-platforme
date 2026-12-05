import { BookOpen, Heart, MoonStar } from "lucide-react";

/** Static product illustration: deliberately independent of app state and API data. */
export default function LandingPreview() {
  return (
    <div
      className="landing-device-frame"
      lang="ar"
      dir="rtl"
      role="img"
      aria-label="صورة توضيحية لواجهة نور: ترحيب، متابعة قراءة سورة الفاتحة، صلاة الظهر الساعة الواحدة وخمس عشرة دقيقة، ودعاء رب زدني علمًا"
    >
      <div className="landing-device-top" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <div className="landing-preview-screen">
        <div className="landing-preview-heading">
          <span>مساحة من السكينة</span>
          <strong>السلام عليكم، أمينة</strong>
        </div>
        <span className="landing-preview-label">صورة توضيحية</span>
        <div className="landing-preview-cards">
          <article className="landing-preview-card landing-preview-reading">
            <span className="landing-preview-icon">
              <BookOpen aria-hidden="true" />
            </span>
            <span className="landing-preview-kicker">تابع من حيث توقفت</span>
            <strong>سورة الفاتحة</strong>
            <span className="landing-preview-detail">الآية ١ · ٧ آيات</span>
          </article>
          <article className="landing-preview-card landing-preview-prayer">
            <span className="landing-preview-icon">
              <MoonStar aria-hidden="true" />
            </span>
            <span className="landing-preview-kicker">الصلاة القادمة</span>
            <strong>الظهر</strong>
            <span className="landing-preview-detail">١٣:١٥ · وقت توضيحي</span>
          </article>
          <article className="landing-preview-card landing-preview-dua">
            <span className="landing-preview-icon">
              <Heart aria-hidden="true" />
            </span>
            <span className="landing-preview-kicker">دعاء اليوم</span>
            <strong className="landing-preview-arabic">رَبِّ زِدْنِي عِلْمًا</strong>
            <span className="landing-preview-detail">سورة طه · ١١٤</span>
          </article>
        </div>
      </div>
    </div>
  );
}
