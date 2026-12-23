import { Download, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { useLanguage } from "../i18n/LanguageContext";

const apkUrl = import.meta.env.VITE_ANDROID_APK_URL?.trim() || "";
export default function DownloadAppPage() {
  const { language } = useLanguage(); const ar = language === "ar";
  return <main className="support-page" lang={language} dir={ar ? "rtl" : "ltr"}><section className="support-page-card download-app-card"><img src="/noor-icon-192.png" width="72" height="72" alt="Noor" /><span className="eyebrow">{ar ? "تطبيق نور" : "NOOR APP"}</span><h1>{ar ? "نزّل نور لأندرويد" : "Download Noor for Android"}</h1><p className="support-page-description">{ar ? "تجربة نور نفسها على هاتفك، باستخدام نفس الحساب والبيانات." : "The same Noor experience on your phone, using the same account and data."}</p>{apkUrl ? <a className="button button--green support-page-action" href={apkUrl} download><Download size={17}/>{ar ? "تحميل APK" : "Download APK"}</a> : <p className="prayer-location-message">{ar ? "سيظهر زر التحميل بعد نشر نسخة APK موقعة." : "The download button will appear after a signed APK is published."}</p>}<div className="support-page-transparency"><ShieldCheck size={19}/><p>{ar ? "يتم توزيع التطبيق من موقع نور الرسمي. فعّل السماح بالتثبيت من هذا المصدر عند الحاجة." : "Distributed from the official Noor website. Allow installation from this source when Android asks."}</p></div><Link className="support-page-back" to="/">{ar ? "العودة إلى نور" : "Back to Noor"}</Link></section></main>;
}
