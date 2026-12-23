import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { DEFAULT_DESCRIPTION, SITE_URL, SOCIAL_IMAGE } from "../seo/site";
import { useLanguage } from "../i18n/LanguageContext";

type RouteMeta = { title: string; description: string; indexable: boolean };

const routeMeta: Record<string, RouteMeta> = {
  "/": {
    title: "نور — القرآن الكريم والصلاة والتعلّم الإسلامي",
    description: DEFAULT_DESCRIPTION,
    indexable: true,
  },
  "/quran": {
    title: "القرآن الكريم — نور",
    description: "تصفّح سور القرآن الكريم واقرأ النص بالرسم العثماني في نور.",
    indexable: true,
  },
  "/learn": {
    title: "التعلّم الإسلامي — نور",
    description: "اكتشف قصص الأنبياء والأدعية والموارد التعليمية الإسلامية في نور.",
    indexable: true,
  },
  "/dashboard": {
    title: "الرئيسية — نور",
    description: "تابع قراءتك ومواردك اليومية في تطبيق نور.",
    indexable: false,
  },
  "/prayer": {
    title: "مواقيت الصلاة — نور",
    description: "تابع مواقيت الصلاة وسجّل صلواتك اليومية في نور.",
    indexable: false,
  },
  "/profile": {
    title: "الملف الشخصي — نور",
    description: "إعداداتك وتقدّمك في تطبيق نور.",
    indexable: false,
  },
  "/recitations": {
    title: "تلاوات القرآن — نور",
    description: "استمع إلى تلاوات القرآن المتاحة في نور.",
    indexable: false,
  },
  "/privacy": {
    title: "سياسة الخصوصية — نور",
    description: "سياسة خصوصية نور، وبيانات المتصفح ومصادر الخدمات الخارجية.",
    indexable: false,
  },
  "/assistant": {
    title: "المساعد الإسلامي الذكي — نور",
    description: "استكشف أسئلتك الإسلامية مع مساعد نور التعليمي.",
    indexable: false,
  },
  "/support": {
    title: "ادعم المطوّر — نور",
    description: "ساهم في دعم تطوير نور واستمراره.",
    indexable: true,
  },
  "/download": {
    title: "نزّل تطبيق نور — نور",
    description: "نزّل تطبيق Noor لأجهزة Android من الموقع الرسمي.",
    indexable: true,
  },
  "/auth": {
    title: "تسجيل الدخول — نور",
    description: "تسجيل الدخول أو إنشاء حساب في نور.",
    indexable: false,
  },
  "/account": {
    title: "حسابي — نور",
    description: "إدارة حساب نور.",
    indexable: false,
  },
};

const englishRouteMeta: Record<string, RouteMeta> = {
  "/": {
    title: "Noor — Quran, prayer, and Islamic learning",
    description:
      "Discover Noor, a calm place to read the Quran, listen to recitations, follow prayer times, and learn.",
    indexable: true,
  },
  "/quran": {
    title: "The Quran — Noor",
    description: "Browse the Quran and read its Uthmani text with Noor.",
    indexable: true,
  },
  "/learn": {
    title: "Islamic learning — Noor",
    description: "Explore stories of the Prophets, duas, and Islamic learning resources in Noor.",
    indexable: true,
  },
  "/dashboard": {
    title: "Home — Noor",
    description: "Continue reading and explore your daily resources in Noor.",
    indexable: false,
  },
  "/prayer": {
    title: "Prayer times — Noor",
    description: "Follow prayer times and mark your daily prayers in Noor.",
    indexable: false,
  },
  "/profile": {
    title: "Profile — Noor",
    description: "Your preferences and progress in Noor.",
    indexable: false,
  },
  "/recitations": {
    title: "Quran recitations — Noor",
    description: "Listen to Quran recitations available in Noor.",
    indexable: false,
  },
  "/privacy": {
    title: "Privacy Policy — Noor",
    description: "How Noor stores local browser data and uses external services.",
    indexable: false,
  },
  "/assistant": {
    title: "Islamic AI assistant — Noor",
    description: "Explore Islamic questions with the Noor learning assistant.",
    indexable: false,
  },
  "/support": {
    title: "Support the developer — Noor",
    description: "Help support the continued development of Noor.",
    indexable: true,
  },
  "/download": {
    title: "Download Noor for Android",
    description: "Download the Noor Android app from the official website.",
    indexable: true,
  },
  "/auth": {
    title: "Sign in — Noor",
    description: "Sign in or create a Noor account.",
    indexable: false,
  },
  "/account": {
    title: "My account — Noor",
    description: "Manage your Noor account.",
    indexable: false,
  },
};

function metaFor(pathname: string, language: "ar" | "en"): RouteMeta {
  const normalized = pathname.length > 1 ? pathname.replace(/\/$/, "") : pathname;
  const routes = language === "en" ? englishRouteMeta : routeMeta;
  if (routes[normalized]) return routes[normalized];
  if (normalized.startsWith("/auth")) {
    return language === "en"
      ? {
          title: "Account authentication — Noor",
          description: "Noor account authentication.",
          indexable: false,
        }
      : {
          title: "مصادقة الحساب — نور",
          description: "مصادقة حساب نور.",
          indexable: false,
        };
  }
  if (/^\/quran\/[^/]+$/.test(normalized)) {
    return language === "en"
      ? {
          title: "Quran reader — Noor",
          description: "Read a surah of the Quran with Noor.",
          indexable: false,
        }
      : {
          title: "قارئ القرآن — نور",
          description: "اقرأ سورة من القرآن الكريم في تطبيق نور.",
          indexable: false,
        };
  }
  return language === "en"
    ? {
        title: "Page not found — Noor",
        description: "This Noor page could not be found.",
        indexable: false,
      }
    : {
        title: "الصفحة غير موجودة — نور",
        description: "تعذّر العثور على هذه الصفحة في نور.",
        indexable: false,
      };
}

function upsertMeta(name: string, content: string) {
  let element = document.head.querySelector<HTMLMetaElement>(`meta[name="${name}"]`);
  if (!element) {
    element = document.createElement("meta");
    element.name = name;
    document.head.append(element);
  }
  element.content = content;
}

function upsertPropertyMeta(property: string, content: string) {
  let element = document.head.querySelector<HTMLMetaElement>(`meta[property="${property}"]`);
  if (!element) {
    element = document.createElement("meta");
    element.setAttribute("property", property);
    document.head.append(element);
  }
  element.content = content;
}

export default function PageMeta() {
  const { pathname } = useLocation();
  const { language } = useLanguage();

  useEffect(() => {
    const meta = metaFor(pathname, language);
    const canonicalUrl = `${SITE_URL}${pathname === "/" ? "/" : pathname.replace(/\/$/, "")}`;
    document.title = meta.title;
    upsertMeta("description", meta.description);
    upsertMeta("robots", meta.indexable ? "index,follow" : "noindex,follow");
    upsertMeta("twitter:card", "summary_large_image");
    upsertMeta("twitter:title", meta.title);
    upsertMeta("twitter:description", meta.description);
    upsertMeta("twitter:url", canonicalUrl);
    upsertMeta("twitter:image", SOCIAL_IMAGE);
    upsertMeta(
      "twitter:image:alt",
      language === "ar"
        ? "نور، مساحة هادئة للقرآن والتعلّم الإسلامي"
        : "Noor, a calm space for Quran and Islamic learning",
    );
    upsertPropertyMeta("og:title", meta.title);
    upsertPropertyMeta("og:description", meta.description);
    upsertPropertyMeta("og:type", "website");
    upsertPropertyMeta("og:site_name", "Noor | نور");
    upsertPropertyMeta("og:url", canonicalUrl);
    upsertPropertyMeta("og:image", SOCIAL_IMAGE);
    upsertPropertyMeta("og:image:width", "1200");
    upsertPropertyMeta("og:image:height", "630");
    upsertPropertyMeta(
      "og:image:alt",
      language === "ar"
        ? "نور، مساحة هادئة للقرآن والتعلّم الإسلامي"
        : "Noor, a calm space for Quran and Islamic learning",
    );
    upsertPropertyMeta("og:locale", language === "ar" ? "ar_AR" : "en_US");
    upsertPropertyMeta("og:locale:alternate", language === "ar" ? "en_US" : "ar_AR");

    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.rel = "canonical";
      document.head.append(canonical);
    }
    canonical.href = canonicalUrl;

    let alternate = document.head.querySelector<HTMLLinkElement>(
      'link[rel="alternate"][hreflang="ar"]',
    );
    if (!alternate) {
      alternate = document.createElement("link");
      alternate.rel = "alternate";
      alternate.hreflang = "ar";
      document.head.append(alternate);
    }
    alternate.href = canonicalUrl;
  }, [pathname, language]);

  return null;
}
