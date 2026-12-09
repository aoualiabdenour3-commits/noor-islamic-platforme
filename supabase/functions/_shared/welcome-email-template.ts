export type WelcomeEmailLanguage = "ar" | "en";

export type WelcomeEmail = {
  subject: string;
  html: string;
  text: string;
};

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });
}

export function createWelcomeEmail(
  name: string | null,
  language: WelcomeEmailLanguage,
  appUrl: string,
): WelcomeEmail {
  const safeName = name?.trim().slice(0, 30);
  const safeAppUrl = escapeHtml(appUrl);
  const isArabic = language === "ar";
  const greeting = isArabic
    ? safeName
      ? `السلام عليكم ${escapeHtml(safeName)}،`
      : "السلام عليكم،"
    : safeName
      ? `Assalamu alaikum, ${escapeHtml(safeName)}.`
      : "Assalamu alaikum.";
  const title = isArabic ? "مرحبًا بك في نور" : "Welcome to Noor";
  const introduction = isArabic
    ? "مساحة هادئة للتعلّم والتأمل. استكشف القرآن الكريم، والقصص والدروس الإسلامية، والأذكار، ومواقيت الصلاة."
    : "A calm place to learn and reflect. Explore the Quran, Islamic stories and lessons, adhkar, and prayer times.";
  const encouragement = isArabic
    ? "سعداء بانضمامك إلينا. ابدأ رحلتك التعليمية على مهل، واكتشف ما يلهمك كل يوم."
    : "We’re glad you’re here. Start your learning journey at your own pace and discover something meaningful each day.";
  const button = isArabic ? "ابدأ رحلتك" : "Start learning";
  const text = `${greeting}\n\n${title}\n\n${introduction}\n\n${encouragement}\n\n${button}: ${appUrl}`;

  return {
    subject: title,
    text,
    html: `<!doctype html>
<html lang="${isArabic ? "ar" : "en"}" dir="${isArabic ? "rtl" : "ltr"}">
  <body style="margin:0;background:#f8f5eb;color:#17372f;font-family:Arial,Helvetica,sans-serif">
    <div style="padding:32px 16px">
      <div style="max-width:560px;margin:0 auto;overflow:hidden;border:1px solid #e6dfcf;border-radius:20px;background:#fffdfa">
        <div style="height:8px;background:#c5a45d"></div>
        <div style="padding:36px 32px">
          <p style="margin:0 0 12px;color:#075b46;font-size:16px;font-weight:700">نور <span style="color:#c5a45d">• Noor</span></p>
          <p style="margin:0 0 10px;color:#728078;font-size:15px">${greeting}</p>
          <h1 style="margin:0 0 18px;color:#075b46;font-size:28px;line-height:1.35">${title}</h1>
          <p style="margin:0 0 14px;font-size:16px;line-height:1.8">${introduction}</p>
          <p style="margin:0 0 26px;font-size:16px;line-height:1.8">${encouragement}</p>
          <a href="${safeAppUrl}" style="display:inline-block;border-radius:10px;background:#075b46;padding:13px 22px;color:#fffdfa;font-size:15px;font-weight:700;text-decoration:none">${button}</a>
        </div>
        <div style="height:5px;background:#c5a45d"></div>
      </div>
    </div>
  </body>
</html>`,
  };
}
