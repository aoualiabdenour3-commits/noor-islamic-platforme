import { ArrowLeft, ArrowRight, HeartHandshake, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { useLanguage } from "../i18n/LanguageContext";

export default function SupportPage() {
  const { language, t } = useLanguage();
  const Arrow = language === "ar" ? ArrowLeft : ArrowRight;

  return (
    <main className="support-page" lang={language} dir={language === "ar" ? "rtl" : "ltr"}>
      <section className="support-page-card">
        <div className="support-page-icon">
          <HeartHandshake size={27} />
        </div>
        <span className="eyebrow">{t("supportPageEyebrow")}</span>
        <h1>{t("supportPageTitle")}</h1>
        <p className="support-page-description">{t("supportPageDescription")}</p>
        <div className="support-page-transparency">
          <ShieldCheck size={19} />
          <p>{t("supportTransparency")}</p>
        </div>
        <a
          className="button button--green support-page-action"
          href="https://www.da3amni.com/toji16dz/tip"
          target="_blank"
          rel="noopener noreferrer"
        >
          {t("supportAction")} <Arrow size={17} />
        </a>
        <Link className="support-page-back" to="/">
          {t("privacyBack")}
        </Link>
        <Link className="support-page-back" to="/download">
          {language === "ar" ? "نزّل تطبيق أندرويد" : "Download Android app"}
        </Link>
      </section>
    </main>
  );
}
