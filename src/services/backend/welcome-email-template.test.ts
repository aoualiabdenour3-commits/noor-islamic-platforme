import { describe, expect, it } from "vitest";
import { createWelcomeEmail } from "../../../supabase/functions/_shared/welcome-email-template";

describe("createWelcomeEmail", () => {
  it("creates an English Noor welcome with escaped user-provided content", () => {
    const email = createWelcomeEmail('<script>alert("x")</script>', "en", "https://noor.example");

    expect(email.subject).toBe("Welcome to Noor");
    expect(email.text).toContain("Quran, Islamic stories and lessons, adhkar, and prayer times");
    expect(email.html).toContain('dir="ltr"');
    expect(email.html).toContain("#075b46");
    expect(email.html).toContain("#f8f5eb");
    expect(email.html).toContain("#c5a45d");
    expect(email.html).not.toContain("<script>");
    expect(email.html).toContain("&lt;script&gt;");
    expect(email.html).toContain("https://noor.example");
  });

  it("creates an Arabic right-to-left welcome when no name is available", () => {
    const email = createWelcomeEmail(null, "ar", "https://noor.example");

    expect(email.subject).toBe("مرحبًا بك في نور");
    expect(email.html).toContain('lang="ar" dir="rtl"');
    expect(email.text).toContain("السلام عليكم،");
    expect(email.text).toContain("ابدأ رحلتك");
  });
});
