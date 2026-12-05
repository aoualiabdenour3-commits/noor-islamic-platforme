import siteConfig from "../../seo-site.json";

export const SITE_URL = siteConfig.siteUrl.replace(/\/$/, "");
export const DEFAULT_DESCRIPTION =
  "اكتشف نور، مساحة هادئة لقراءة القرآن والاستماع إلى التلاوات ومتابعة مواقيت الصلاة والتعلّم الإسلامي.";
export const SOCIAL_IMAGE = `${SITE_URL}/noor-social.png`;
