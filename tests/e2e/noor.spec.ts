import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const chapters = [1, 2, 94].map((id) => ({
  id,
  name_arabic: id === 1 ? "الفاتحة" : id === 2 ? "البقرة" : "الشرح",
  name_simple: id === 1 ? "Al-Fatihah" : id === 2 ? "Al-Baqarah" : "Ash-Sharh",
  verses_count: id === 1 ? 7 : id === 2 ? 286 : 8,
  revelation_place: id === 2 ? "madinah" : "makkah",
  translated_name: { name: "The Opening" },
}));

async function mockApis(page: import("@playwright/test").Page) {
  await page.route("https://api.quran.com/**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith("/chapters")) return route.fulfill({ json: { chapters } });
    if (url.pathname.includes("/resources/recitations"))
      return route.fulfill({
        json: { recitations: [{ id: 12, reciter_name: "Test Reciter", style: "Murattal" }] },
      });
    if (url.pathname.includes("/chapter_recitations/"))
      return route.fulfill({
        json: { audio_file: { audio_url: "https://audio.test/recitation.wav" } },
      });
    if (url.pathname.includes("/verses/by_chapter/"))
      return route.fulfill({
        json: {
          verses: Array.from(
            {
              length:
                Number(url.pathname.split("/").pop()) === 1
                  ? 7
                  : Number(url.pathname.split("/").pop()) === 2
                    ? 286
                    : 8,
            },
            (_, i) => ({
              id: i + 1,
              verse_number: i + 1,
              verse_key: `${url.pathname.split("/").pop()}:${i + 1}`,
              text_uthmani: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ",
              page_number: Math.floor(i / 8) + 1,
              translations: [{ text: "In the name of Allah, the Most Merciful." }],
            }),
          ),
        },
      });
    if (url.pathname.endsWith("/search"))
      return route.fulfill({
        json: {
          search: {
            results: [{ verse_key: "2:255", text: "Allah! There is no deity except Him." }],
          },
        },
      });
    return route.fulfill({ json: {} });
  });
  await page.route("https://api.aladhan.com/**", async (route) =>
    route.fulfill({
      json: {
        code: 200,
        data: {
          timings: {
            Fajr: "05:00",
            Sunrise: "06:30",
            Dhuhr: "12:30",
            Asr: "15:30",
            Maghrib: "17:45",
            Isha: "19:00",
          },
        },
      },
    }),
  );
}

async function mockSupabaseAuth(page: import("@playwright/test").Page) {
  await page.addInitScript(() => {
    localStorage.setItem("noor.onboarding.completed", "true");
  });
  await page.route("https://zeophwedwvebkuclnocg.supabase.co/auth/v1/**", async (route) => {
    const url = new URL(route.request().url());
    const now = Math.floor(Date.now() / 1000);
    if (url.pathname.endsWith("/token")) {
      return route.fulfill({
        json: {
          access_token: "test-access-token",
          refresh_token: "test-refresh-token",
          expires_in: 3600,
          expires_at: now + 3600,
          token_type: "bearer",
          user: {
            id: "00000000-0000-4000-8000-000000000001",
            aud: "authenticated",
            role: "authenticated",
            email: "test@example.com",
            email_confirmed_at: new Date().toISOString(),
            app_metadata: { provider: "email", providers: ["email"] },
            user_metadata: { display_name: "Test User" },
            created_at: new Date().toISOString(),
          },
        },
      });
    }
    if (url.pathname.endsWith("/signup")) {
      const user = {
        id: "00000000-0000-4000-8000-000000000001",
        aud: "authenticated",
        role: "authenticated",
        email: "test@example.com",
        email_confirmed_at: new Date().toISOString(),
        app_metadata: { provider: "email", providers: ["email"] },
        user_metadata: { display_name: "Test User" },
        created_at: new Date().toISOString(),
      };
      return route.fulfill({
        json: {
          access_token: "test-access-token",
          refresh_token: "test-refresh-token",
          expires_in: 3600,
          expires_at: now + 3600,
          token_type: "bearer",
          user,
        },
      });
    }
    return route.fulfill({ json: {} });
  });
}

test("landing prerenders and hydrates without Quran or AlAdhan requests", async ({ page }) => {
  const external: string[] = [];
  const errors: string[] = [];
  page.on("request", (request) => {
    if (/quran\.com|aladhan\.com/.test(request.url())) external.push(request.url());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: "ادعم نور" })).toHaveAttribute(
    "href",
    "https://www.da3amni.com/toji16dz/tip",
  );
  await expect.poll(() => external).toEqual([]);
  expect(errors).toEqual([]);
});

test("landing language toggle switches UI direction and language", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Switch language to English" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Quran");
});

test("unauthenticated dashboard redirects to auth and back home remains available", async ({
  page,
}) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/auth$/);
  await expect(page.getByRole("tab", { name: "تسجيل الدخول" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(page.getByRole("link", { name: "العودة إلى الرئيسية" })).toBeVisible();
  await page.getByRole("link", { name: "العودة إلى الرئيسية" }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("guest mode opens public features and keeps account and admin routes protected", async ({
  page,
}) => {
  await mockApis(page);
  await mockSupabaseAuth(page);
  await page.goto("/auth/signup");
  await expect(page.getByRole("button", { name: "متابعة كضيف" })).toBeVisible();
  await page.goto("/auth");
  await page.getByRole("button", { name: "متابعة كضيف" }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByRole("button", { name: "تخطَّ الآن" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByText("تستكشف نور كضيف")).toBeVisible();
  await page.reload();
  await expect(page.getByText("تستكشف نور كضيف")).toBeVisible();

  await page.goto("/quran");
  await expect(page).toHaveURL(/\/quran$/);
  await page.goto("/learn");
  await expect(page).toHaveURL(/\/learn$/);
  await page.goto("/prayer");
  await expect(page).toHaveURL(/\/prayer$/);
  await page.goto("/recitations");
  await expect(page).toHaveURL(/\/recitations$/);
  await page.goto("/profile");
  await expect(page.getByText(/بياناتك مؤقتة/)).toBeVisible();
  await expect(page.getByRole("link", { name: "إنشاء حساب", exact: true })).toBeVisible();

  await page.goto("/account");
  await expect(page).toHaveURL(/\/auth$/);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/auth$/);
});

test("guest onboarding saves identity and preferences through completion", async ({ page }) => {
  await mockApis(page);
  await mockSupabaseAuth(page);
  await page.goto("/auth");
  await page.getByRole("button", { name: "متابعة كضيف" }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByRole("button", { name: "ابدأ التخصيص" }).click();
  await expect(page.locator(".onboarding-avatar-option")).toHaveCount(14);
  await page.getByLabel("الاسم الظاهر (اختياري)").fill("Ahmed");
  await page.getByRole("button", { name: "هلال" }).click();
  await page.getByRole("button", { name: "متابعة" }).click();
  await page.getByRole("button", { name: "القرآن والتلاوة" }).click();
  await page.getByRole("button", { name: "متابعة" }).click();
  await page.getByLabel("اللغة المفضلة").selectOption("en");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.getByLabel("Daily Quran reading goal").selectOption("15");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: /Ahmed/ })).toBeVisible();
  await page.getByRole("button", { name: "Begin my journey" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByText("Exploring Noor as a guest")).toBeVisible();
  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("noor.onboarding") ?? "{}"),
  );
  expect(saved).toMatchObject({
    completed: true,
    displayName: "Ahmed",
    avatarId: "symbol-crescent",
    language: "en",
    interests: ["quran"],
    dailyQuranGoal: 15,
  });
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem("noor.wird") ?? "{}").goal),
  ).toBe(15);
});

test("five-destination navigation follows routes and browser history on mobile and desktop", async ({
  page,
}) => {
  await mockApis(page);
  await mockSupabaseAuth(page);
  await page.goto("/auth");
  await page.getByRole("button", { name: "متابعة كضيف" }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByRole("button", { name: "تخطَّ الآن" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);

  const nav = page.getByRole("navigation", { name: "التنقل الرئيسي" });
  await expect(nav.locator("a")).toHaveCount(5);
  await expect(nav.getByRole("link", { name: "الرئيسية" })).toHaveAttribute("aria-current", "page");
  await nav.getByRole("link", { name: "القرآن" }).click();
  await expect(page).toHaveURL(/\/quran$/);
  await nav.getByRole("link", { name: "تعلّم" }).click();
  await expect(page).toHaveURL(/\/learn$/);
  await nav.getByRole("link", { name: "استكشف" }).click();
  await expect(page).toHaveURL(/\/prayer$/);
  await nav.getByRole("link", { name: "ملفي" }).click();
  await expect(page).toHaveURL(/\/profile$/);
  await page.goBack();
  await expect(nav.getByRole("link", { name: "استكشف" })).toHaveAttribute("aria-current", "page");
  await page.goForward();
  await expect(nav.getByRole("link", { name: "ملفي" })).toHaveAttribute("aria-current", "page");

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(nav).toBeVisible();
  await expect
    .poll(() =>
      nav.evaluate((element) => {
        const bounds = element.getBoundingClientRect();
        return bounds.left >= 0 && bounds.right <= window.innerWidth;
      }),
    )
    .toBe(true);
});

test("home dashboard preserves its reading, prayer, audio, learning, and progress features", async ({
  page,
}) => {
  await mockApis(page);
  await mockSupabaseAuth(page);
  await page.route("https://zeophwedwvebkuclnocg.supabase.co/rest/v1/**", (route) =>
    route.fulfill({ json: [] }),
  );
  await page.addInitScript(() => {
    localStorage.setItem("noor.displayName", JSON.stringify("Amina"));
    localStorage.setItem("noor.progress", JSON.stringify({ surahId: 94, verse: 5 }));
    localStorage.setItem("noor.learningProgress", JSON.stringify({ lesson1: 100 }));
  });
  await page.goto("/auth");
  await page.getByLabel("البريد الإلكتروني").fill("test@example.com");
  await page.getByLabel("كلمة المرور").fill("Test-password1");
  await page.getByRole("button", { name: "تسجيل الدخول" }).click();

  await expect(page.getByRole("heading", { level: 1 })).toContainText("Amina");
  await expect(page.getByText("آية اليوم")).toBeVisible();
  await expect(page.getByRole("heading", { name: "تابع القراءة" })).toBeVisible();
  await expect(page.getByText("الآية 5")).toBeVisible();
  await expect(page.getByText("صلواتك")).toBeVisible();
  await expect(page.getByRole("link", { name: /صوت لكل لحظة/ })).toBeVisible();
  await expect(page.getByText("قصة للتأمل")).toBeVisible();
  await expect(page.getByText("1 درس مكتمل")).toBeVisible();
  await expect(page.getByRole("link", { name: "جميع الأدعية" })).toHaveAttribute(
    "href",
    "/learn?tab=duas",
  );
  await expect(page.getByLabel("الهدف اليومي")).toBeVisible();
  await expect(page.getByLabel("وحدة الورد")).toBeVisible();

  await page.getByLabel("الهدف اليومي").fill("12");
  await expect(page.getByLabel("الهدف اليومي")).toHaveValue("12");
  await expect
    .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("noor.wird") ?? "{}").goal))
    .toBe(12);

  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() =>
      page.locator(".home-page").evaluate((element) => element.scrollWidth <= element.clientWidth),
    )
    .toBe(true);
});

test("daily verse stays cached for the day and links to the selected ayah", async ({ page }) => {
  const verseRequests: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname.includes("/verses/by_chapter/")) verseRequests.push(url.pathname);
  });
  await mockApis(page);
  await mockSupabaseAuth(page);
  await page.route("https://zeophwedwvebkuclnocg.supabase.co/rest/v1/**", (route) =>
    route.fulfill({ json: [] }),
  );
  await page.goto("/auth");
  await page.getByLabel("البريد الإلكتروني").fill("test@example.com");
  await page.getByLabel("كلمة المرور").fill("Test-password1");
  await page.getByRole("button", { name: "تسجيل الدخول" }).click();

  const verseText = page.locator(".hero-arabic");
  const translation = page.locator(".hero-translation");
  const reference = page.locator(".hero-reference");
  await expect(verseText).toBeVisible();
  await expect(translation).not.toBeEmpty();
  await expect(reference).toContainText(/سورة .+ · \d+:\d+/);
  const match = (await reference.innerText()).match(/(\d+):(\d+)/);
  expect(match).not.toBeNull();
  await expect(page.getByRole("link", { name: "اقرأ السورة كاملة" })).toHaveAttribute(
    "href",
    `/quran/${match?.[1]}?verse=${match?.[2]}`,
  );
  const bookmarkButton = page.locator(".hero-bookmark");
  await expect(bookmarkButton).toBeVisible();
  await expect(bookmarkButton).toHaveAccessibleName("احفظ الآية");
  await bookmarkButton.click();
  await expect(bookmarkButton).toHaveAttribute("aria-pressed", "true");
  expect(verseRequests).toHaveLength(1);

  const arabicText = await verseText.innerText();
  const translationText = await translation.innerText();
  await page.reload();
  await expect(verseText).toHaveText(arabicText);
  await expect(translation).toHaveText(translationText);
  await expect(reference).toContainText(`${match?.[1]}:${match?.[2]}`);
  expect(verseRequests).toHaveLength(1);
});

test("auth page switches between sign up and log in", async ({ page }) => {
  await page.goto("/auth");
  await page.getByRole("tab", { name: "إنشاء حساب" }).click();
  await expect(page).toHaveURL(/\/auth\/signup$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("إنشاء حساب");
  await page.getByRole("tab", { name: "تسجيل الدخول" }).click();
  await expect(page).toHaveURL(/\/auth$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("تسجيل الدخول");
});

test("learning stories can be searched without changing tabs", async ({ page }) => {
  await page.goto("/learn");
  await page.getByRole("searchbox", { name: "ابحث في القصص" }).fill("يوسف");
  await expect(page.getByText("النبي يوسف عليه السلام", { exact: true })).toBeVisible();
  await expect(page.getByText("النبي آدم عليه السلام", { exact: true })).not.toBeVisible();
});

test("adhkar favorites, daily counters, completion, and reflection review persist locally", async ({
  page,
}) => {
  await page.goto("/learn?tab=duas");
  await page.getByRole("button", { name: "الطعام", exact: true }).click();
  await expect(page.getByRole("heading", { name: "قبل الطعام" })).toBeVisible();
  const beforeFoodCard = page.locator(".dua-list-card").filter({
    has: page.getByRole("heading", { name: "قبل الطعام" }),
  });
  await page.getByRole("button", { name: "زيادة عداد اليوم لـ قبل الطعام" }).click();
  await page.getByRole("button", { name: "إضافة قبل الطعام إلى المفضلة" }).click();
  await beforeFoodCard.getByRole("button", { name: "تم اليوم", exact: true }).click();
  await page.reload();
  await expect(page.getByText("1 مكتمل اليوم · 1 تكرار اليوم")).toBeVisible();
  await page.getByRole("button", { name: "المفضلة", exact: true }).click();
  await expect(page.getByRole("heading", { name: "قبل الطعام" })).toBeVisible();

  await page.goto("/learn");
  await page.getByRole("radio", { name: /الاستكبار يمنع التوبة/ }).check();
  await page.getByRole("button", { name: "تحقق" }).click();
  await page.reload();
  await page.getByRole("button", { name: "مراجعة 1 إجابة" }).click();
  await expect(page.getByRole("radio", { name: /الاستكبار يمنع التوبة/ })).toBeChecked();
  await expect(page.getByText("راجع خلاصة الدرس والمصدر.")).toBeVisible();
});

test("get started opens authentication", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "ابدأ الآن" }).first().click();
  await expect(page).toHaveURL(/\/auth$/);
  await expect(page.getByRole("heading", { name: "تسجيل الدخول" })).toBeVisible();
});

test("login redirects successfully authenticated users to the dashboard", async ({ page }) => {
  const welcomeRequests: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.endsWith("/functions/v1/welcome-email")) {
      welcomeRequests.push(request.url());
    }
  });
  await mockSupabaseAuth(page);
  await page.goto("/auth");
  await page.getByLabel("البريد الإلكتروني").fill("test@example.com");
  await page.getByLabel("كلمة المرور").fill("Test-password1");
  await page.getByRole("button", { name: "تسجيل الدخول" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  expect(welcomeRequests).toEqual([]);
});

test("sign up redirects successfully authenticated users to onboarding", async ({ page }) => {
  await page.route("https://zeophwedwvebkuclnocg.supabase.co/functions/v1/welcome-email", (route) =>
    route.fulfill({ status: 502, json: { error: "Email provider unavailable" } }),
  );
  await mockSupabaseAuth(page);
  await page.goto("/auth/signup");
  await page.getByLabel("الاسم").fill("Test User");
  await page.getByLabel("البريد الإلكتروني").fill("test@example.com");
  await page.locator('input[autocomplete="new-password"]').nth(0).fill("Test-password1");
  await page.locator('input[autocomplete="new-password"]').nth(1).fill("Test-password1");
  await page.getByRole("button", { name: "إنشاء حساب" }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
});

test("signup immediately authenticates the user without requesting email verification", async ({
  page,
}) => {
  const authRequests: string[] = [];
  const welcomeRequests: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname.startsWith("/auth/v1/")) authRequests.push(url.pathname);
    if (url.pathname.endsWith("/functions/v1/welcome-email")) {
      welcomeRequests.push(request.headers()["authorization"] ?? "");
    }
  });
  await page.route("https://zeophwedwvebkuclnocg.supabase.co/functions/v1/welcome-email", (route) =>
    route.fulfill({ json: { sent: true } }),
  );
  await mockSupabaseAuth(page);
  await page.goto("/auth/signup");
  await page.getByLabel("الاسم").fill("Test User");
  await page.getByLabel("البريد الإلكتروني").fill("test@example.com");
  await page.locator('input[autocomplete="new-password"]').nth(0).fill("Test-password1");
  await page.locator('input[autocomplete="new-password"]').nth(1).fill("Test-password1");
  await page.getByRole("button", { name: "إنشاء حساب" }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  expect(authRequests).toEqual(["/auth/v1/signup"]);
  await expect.poll(() => welcomeRequests.length).toBe(1);
  expect(welcomeRequests).toEqual(["Bearer test-access-token"]);
});

test("signup transfers eligible guest bookmarks and reading progress without blocking navigation", async ({
  page,
}) => {
  const syncedTables: string[] = [];
  await page.addInitScript(() => {
    sessionStorage.setItem("noor.guest-session", "1");
    localStorage.setItem(
      "noor.bookmarks",
      JSON.stringify([
        {
          key: "94:5",
          arabic: "فَإِنَّ مَعَ الْعُسْرِ يُسْرًا",
          translation: "For indeed, with hardship [will be] ease.",
          surahName: "Ash-Sharh",
          collection: "Favorites",
        },
      ]),
    );
    localStorage.setItem("noor.progress", JSON.stringify({ surahId: 94, verse: 5 }));
    localStorage.setItem(
      "noor.onboarding",
      JSON.stringify({
        version: 1,
        completed: true,
        displayName: "Test User",
        avatarId: "symbol-crescent",
        avatar: {
          version: 1,
          category: "brother",
          variant: 0,
          seed: "noor-avatar-v1:brother:0",
        },
        language: "en",
        interests: ["quran"],
        learningTopics: ["tafsir"],
        reciterId: null,
        ageGroup: null,
        dailyQuranGoal: 15,
        notifications: { prayer: false, quran: true, adhkar: false, verse: true },
      }),
    );
  });
  await mockApis(page);
  await mockSupabaseAuth(page);
  await page.route("https://zeophwedwvebkuclnocg.supabase.co/auth/v1/user", (route) =>
    route.fulfill({
      json: {
        id: "00000000-0000-4000-8000-000000000001",
        aud: "authenticated",
        role: "authenticated",
        email: "test@example.com",
        user_metadata: { display_name: "Test User", preferred_language: "ar" },
        created_at: new Date().toISOString(),
      },
    }),
  );
  await page.route("https://zeophwedwvebkuclnocg.supabase.co/rest/v1/**", async (route) => {
    if (route.request().method() === "POST") {
      syncedTables.push(new URL(route.request().url()).pathname);
    }
    await route.fulfill({ json: [] });
  });
  await page.route("https://zeophwedwvebkuclnocg.supabase.co/functions/v1/welcome-email", (route) =>
    route.fulfill({ json: { sent: true } }),
  );
  await page.goto("/auth/signup");
  await page.getByLabel("الاسم").fill("Test User");
  await page.getByLabel("البريد الإلكتروني").fill("test@example.com");
  await page.locator('input[autocomplete="new-password"]').nth(0).fill("Test-password1");
  await page.locator('input[autocomplete="new-password"]').nth(1).fill("Test-password1");
  await page.getByRole("button", { name: "إنشاء حساب" }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  await expect
    .poll(() =>
      syncedTables.filter((table) => /quran_bookmarks|quran_reading_progress/.test(table)),
    )
    .toHaveLength(2);
  await expect
    .poll(() => syncedTables.some((table) => table.endsWith("/user_preferences")))
    .toBe(true);
  await expect
    .poll(() => syncedTables.some((table) => table.endsWith("/rpc/save_my_onboarding_config")))
    .toBe(true);
});

test("signup reports an error instead of asking for email when no session is returned", async ({
  page,
}) => {
  const welcomeRequests: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.endsWith("/functions/v1/welcome-email")) {
      welcomeRequests.push(request.url());
    }
  });
  await mockSupabaseAuth(page);
  await page.route("https://zeophwedwvebkuclnocg.supabase.co/auth/v1/signup", (route) =>
    route.fulfill({
      json: {
        user: {
          id: "00000000-0000-4000-8000-000000000001",
          aud: "authenticated",
          role: "authenticated",
          email: "test@example.com",
          email_confirmed_at: null,
          app_metadata: { provider: "email", providers: ["email"] },
          user_metadata: { display_name: "Test User" },
          created_at: new Date().toISOString(),
        },
        session: null,
      },
    }),
  );
  await page.goto("/auth/signup");
  await page.getByLabel("الاسم").fill("Test User");
  await page.getByLabel("البريد الإلكتروني").fill("test@example.com");
  await page.locator('input[autocomplete="new-password"]').nth(0).fill("Test-password1");
  await page.locator('input[autocomplete="new-password"]').nth(1).fill("Test-password1");
  await page.getByRole("button", { name: "إنشاء حساب" }).click();
  await expect(page).toHaveURL(/\/auth\/signup$/);
  await expect(page.getByRole("alert")).toContainText("تعذّر تسجيل الدخول تلقائيًا");
  await expect(page.getByText("تحقّق من بريدك لتأكيد الحساب.")).toHaveCount(0);
  expect(welcomeRequests).toEqual([]);
});

test("password recovery sends a reset-link request", async ({ page }) => {
  const authRequests: { path: string; redirectTo?: string }[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname.startsWith("/auth/v1/")) {
      authRequests.push({
        path: url.pathname,
        redirectTo: url.searchParams.get("redirect_to") ?? request.headers()["redirect-to"],
      });
    }
  });
  await mockSupabaseAuth(page);
  await page.goto("/auth/reset");
  await page.getByLabel("البريد الإلكتروني").fill("test@example.com");
  await page.getByRole("button", { name: "استعادة كلمة المرور" }).click();
  await expect(page.getByRole("status")).toContainText(
    "تم إرسال رابط استعادة كلمة المرور إلى بريدك.",
  );
  expect(authRequests).toEqual([
    {
      path: "/auth/v1/recover",
      redirectTo: "http://127.0.0.1:4173/auth/callback?mode=recovery",
    },
  ]);
});

test("invalid credentials remain on the sign-in page and show an error", async ({ page }) => {
  await mockSupabaseAuth(page);
  await page.route("https://zeophwedwvebkuclnocg.supabase.co/auth/v1/token**", (route) =>
    route.fulfill({
      status: 400,
      json: { code: "invalid_credentials", message: "Invalid login credentials" },
    }),
  );
  await page.goto("/auth");
  await page.getByLabel("البريد الإلكتروني").fill("test@example.com");
  await page.getByLabel("كلمة المرور").fill("Wrong-password1");
  await page.getByRole("button", { name: "تسجيل الدخول" }).click();
  await expect(page).toHaveURL(/\/auth$/);
  await expect(page.getByRole("alert")).toBeVisible();
});

test("authenticated sessions persist across a page reload", async ({ page }) => {
  await mockApis(page);
  await mockSupabaseAuth(page);
  await page.goto("/auth");
  await page.getByLabel("البريد الإلكتروني").fill("test@example.com");
  await page.getByLabel("كلمة المرور").fill("Test-password1");
  await page.getByRole("button", { name: "تسجيل الدخول" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.reload();
  await expect(page).toHaveURL(/\/dashboard$/);
});

test("logout clears the session and protects authenticated routes", async ({ page }) => {
  await mockSupabaseAuth(page);
  await page.route("https://zeophwedwvebkuclnocg.supabase.co/rest/v1/**", (route) =>
    route.fulfill({ json: [] }),
  );
  await page.goto("/auth");
  await page.getByLabel("البريد الإلكتروني").fill("test@example.com");
  await page.getByLabel("كلمة المرور").fill("Test-password1");
  await page.getByRole("button", { name: "تسجيل الدخول" }).click();
  await page.goto("/account");
  await page.getByRole("button", { name: "تسجيل الخروج" }).click();
  await expect(page).toHaveURL(/\/(?:auth)?$/);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/auth$/);
});

test("administrator route rejects a regular authenticated user", async ({ page }) => {
  await mockSupabaseAuth(page);
  await page.route("https://zeophwedwvebkuclnocg.supabase.co/rest/v1/app_admin_roles**", (route) =>
    route.fulfill({ json: [] }),
  );
  await page.goto("/auth");
  await page.getByLabel("البريد الإلكتروني").fill("test@example.com");
  await page.getByLabel("كلمة المرور").fill("Test-password1");
  await page.getByRole("button", { name: "تسجيل الدخول" }).click();
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/dashboard$/);
});

test("authorized administrator can load the admin dashboard", async ({ page }) => {
  await mockSupabaseAuth(page);
  await page.route("https://zeophwedwvebkuclnocg.supabase.co/rest/v1/app_admin_roles**", (route) =>
    route.fulfill({ json: [{ role: "super_admin" }] }),
  );
  await page.route(
    "https://zeophwedwvebkuclnocg.supabase.co/rest/v1/rpc/admin_dashboard_stats",
    (route) =>
      route.fulfill({
        json: {
          total_users: 7,
          published_stories: 3,
          draft_stories: 1,
          lessons: 4,
          categories: 2,
        },
      }),
  );
  await page.goto("/auth");
  await page.getByLabel("البريد الإلكتروني").fill("test@example.com");
  await page.getByLabel("كلمة المرور").fill("Test-password1");
  await page.getByRole("button", { name: "تسجيل الدخول" }).click();
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "لوحة الإدارة" })).toBeVisible();
  await expect(page.getByRole("link", { name: "المستخدمون" })).toBeVisible();
});

test("signed-out profile does not request private activity", async ({ page }) => {
  const activityRequests: string[] = [];
  await mockApis(page);
  page.on("request", (request) => {
    if (request.url().includes("/rest/v1/user_activity_events")) {
      activityRequests.push(request.url());
    }
  });
  await page.goto("/profile");
  await expect(page.getByRole("link", { name: "سجّل الدخول لعرض نشاطك" })).toBeVisible();
  expect(activityRequests).toEqual([]);
});

test("profile heatmap loads only the signed-in user's activity", async ({ page }) => {
  const activityQuery: URL[] = [];
  const dateParts = new Intl.DateTimeFormat("en", {
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const getPart = (type: string) => dateParts.find((part) => part.type === type)?.value ?? "";
  const today = `${getPart("year")}-${getPart("month")}-${getPart("day")}`;
  const yesterdayDate = new Date(`${today}T00:00:00.000Z`);
  yesterdayDate.setUTCDate(yesterdayDate.getUTCDate() - 1);
  const yesterday = yesterdayDate.toISOString().slice(0, 10);
  await mockApis(page);
  await mockSupabaseAuth(page);
  await page.route("https://zeophwedwvebkuclnocg.supabase.co/rest/v1/**", (route) =>
    route.fulfill({ json: [] }),
  );
  await page.route(
    "https://zeophwedwvebkuclnocg.supabase.co/rest/v1/user_activity_events**",
    async (route) => {
      activityQuery.push(new URL(route.request().url()));
      return route.fulfill({
        json: [
          { activity_date: yesterday, activity_count: 2, activity_score: 4 },
          { activity_date: today, activity_count: 1, activity_score: 2 },
        ],
      });
    },
  );
  await page.route(
    "https://zeophwedwvebkuclnocg.supabase.co/rest/v1/rpc/get_my_activity_stats",
    (route) =>
      route.fulfill({
        json: [
          {
            total_active_days: 5,
            total_activities: 9,
            current_streak: 2,
            longest_streak: 4,
          },
        ],
      }),
  );
  await page.goto("/auth");
  await page.getByLabel("البريد الإلكتروني").fill("test@example.com");
  await page.getByLabel("كلمة المرور").fill("Test-password1");
  await page.getByRole("button", { name: "تسجيل الدخول" }).click();
  await page.goto("/profile");
  await expect(page.getByRole("heading", { name: "النشاط" })).toBeVisible();
  await expect(page.locator(".activity-stat").nth(0)).toContainText("5");
  await expect(page.locator(".activity-stat").nth(1)).toContainText("9");
  await expect(page.locator(".activity-stat").nth(2)).toContainText("2");
  expect(await page.locator(".activity-weeks .activity-cell").count()).toBeGreaterThanOrEqual(182);
  await expect.poll(() => activityQuery.length).toBeGreaterThan(0);
  expect(
    activityQuery.every(
      (url) => url.searchParams.get("user_id") === "eq.00000000-0000-4000-8000-000000000001",
    ),
  ).toBe(true);
});

test("guest avatar changes save locally and survive reload", async ({ page }) => {
  const profileRequests: string[] = [];
  await mockApis(page);
  page.on("request", (request) => {
    if (request.url().includes("/rest/v1/profiles")) profileRequests.push(request.url());
  });
  await page.goto("/profile");
  await page.getByRole("button", { name: "تعديل الصورة" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "أخت" }).click();
  await dialog.getByRole("button", { name: "حفظ" }).click();
  await expect(page.locator(".profile-avatar-portrait")).toHaveAttribute("aria-label", /أخت/);
  expect(profileRequests).toEqual([]);
  await page.reload();
  await expect(page.locator(".profile-avatar-portrait")).toHaveAttribute("aria-label", /أخت/);
});

test("avatar changes can be cancelled, saved, and reloaded across languages", async ({ page }) => {
  const savedConfiguration: {
    version: number;
    category: string;
    variant: number;
    seed: string;
  } = {
    version: 1,
    category: "brother",
    variant: 2,
    seed: "noor-avatar-v1:brother:2",
  };
  const saveRequests: (typeof savedConfiguration)[] = [];
  await mockApis(page);
  await mockSupabaseAuth(page);
  await page.route("https://zeophwedwvebkuclnocg.supabase.co/rest/v1/**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith("/profiles") && route.request().method() === "GET") {
      return route.fulfill({
        json: { account_settings: { avatar: savedConfiguration } },
      });
    }
    if (url.pathname.endsWith("/rpc/save_my_avatar_config")) {
      const request = route.request().postDataJSON() as {
        p_avatar_config: typeof savedConfiguration;
      };
      saveRequests.push(request.p_avatar_config);
      Object.assign(savedConfiguration, request.p_avatar_config);
      return route.fulfill({ json: true });
    }
    return route.fulfill({ json: [] });
  });
  await page.goto("/auth");
  await page.getByLabel("البريد الإلكتروني").fill("test@example.com");
  await page.getByLabel("كلمة المرور").fill("Test-password1");
  await page.getByRole("button", { name: "تسجيل الدخول" }).click();
  await page.goto("/profile");
  await expect(page.locator(".profile-avatar-portrait")).toHaveAttribute("aria-label", /أخ/);

  await page.getByRole("button", { name: "تعديل الصورة" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAttribute("dir", "rtl");
  await dialog.getByRole("button", { name: "أخت" }).click();
  await expect(dialog.locator(".noor-avatar-hair")).toHaveCount(0);
  await dialog.getByRole("button", { name: "إلغاء" }).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.locator(".profile-avatar-portrait")).toHaveAttribute("aria-label", /أخ/);
  expect(saveRequests).toHaveLength(0);

  await page.getByRole("button", { name: "English" }).click();
  await page.getByRole("button", { name: "Edit Avatar" }).click();
  await expect(dialog).toHaveAttribute("dir", "ltr");
  await dialog.getByRole("button", { name: "Sister" }).click();
  await expect(dialog.locator(".noor-avatar-hair")).toHaveCount(0);
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.locator(".profile-avatar-portrait")).toHaveAttribute("aria-label", /Sister/);
  expect(saveRequests).toEqual([
    {
      version: 1,
      category: "sister",
      variant: 0,
      seed: "noor-avatar-v1:sister:0",
    },
  ]);

  const savedAvatarArtwork = await page.locator(".profile-avatar-portrait svg").innerHTML();
  await page.reload();
  await expect(page.locator(".profile-avatar-portrait")).toHaveAttribute("aria-label", /Sister/);
  expect(await page.locator(".profile-avatar-portrait svg").innerHTML()).toBe(savedAvatarArtwork);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Edit Avatar" }).click();
  await expect(dialog).toBeVisible();
  const dialogBox = await dialog.boundingBox();
  expect(dialogBox?.width).toBeLessThanOrEqual(390);
  await dialog.getByRole("button", { name: "Cancel" }).click();
});

test("Quran and prayer deep links survive refresh", async ({ page }) => {
  await mockApis(page);
  await page.goto("/quran/2");
  await expect(page.getByRole("heading", { name: "البقرة" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "البقرة" })).toBeVisible();
  await page.goto("/prayer");
  await expect(page.getByRole("heading", { name: "الصلاة", exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "الصلاة", exact: true })).toBeVisible();
});

test("Quran search shows verse references and a reader jump link", async ({ page }) => {
  await mockApis(page);
  await page.goto("/quran");
  await page.getByPlaceholder("ابحث عن سورة…").fill("Allah is");
  const result = page.locator(".quran-result");
  await expect(result).toBeVisible();
  await expect(result).toContainText("2:255");
  await expect(result).toHaveAttribute("href", "/quran/2?verse=255");
});

test("unknown routes show the Arabic not-found page", async ({ page }) => {
  await mockApis(page);
  await page.goto("/route-does-not-exist");
  await expect(page.getByRole("heading", { name: "يبدو أن هذه الصفحة غير متاحة." })).toBeVisible();
  await expect(page.getByRole("link", { name: "الصفحة الرئيسية", exact: true })).toBeVisible();
});

test("audio pause and resume preserves the current position", async ({ page }) => {
  await mockApis(page);
  await page.route("https://audio.test/recitation.wav", async (route) => {
    const sampleRate = 8_000;
    const samples = sampleRate * 20;
    const wav = Buffer.alloc(44 + samples * 2);
    wav.write("RIFF", 0);
    wav.writeUInt32LE(36 + samples * 2, 4);
    wav.write("WAVE", 8);
    wav.write("fmt ", 12);
    wav.writeUInt32LE(16, 16);
    wav.writeUInt16LE(1, 20);
    wav.writeUInt16LE(1, 22);
    wav.writeUInt32LE(sampleRate, 24);
    wav.writeUInt32LE(sampleRate * 2, 28);
    wav.writeUInt16LE(2, 32);
    wav.writeUInt16LE(16, 34);
    wav.write("data", 36);
    wav.writeUInt32LE(samples * 2, 40);
    return route.fulfill({ status: 200, contentType: "audio/wav", body: wav });
  });
  await page.goto("/recitations");
  await page.getByRole("button", { name: "تشغيل" }).first().click();
  const progress = page.getByRole("slider", { name: "تقدم التسجيل" });
  await expect(page.getByRole("button", { name: "إيقاف مؤقت" })).toBeVisible();
  await expect.poll(async () => Number(await progress.inputValue())).toBeGreaterThan(1);
  await page.getByRole("button", { name: "إيقاف مؤقت" }).click();
  const pausedAt = Number(await progress.inputValue());
  await page.getByRole("button", { name: "تشغيل", exact: true }).last().click();
  await expect.poll(async () => Number(await progress.inputValue())).toBeGreaterThan(pausedAt);
  expect(Number(await progress.inputValue())).toBeLessThan(pausedAt + 2);
});

test("landing keyboard navigation reaches visible interactive elements", async ({ page }) => {
  await page.goto("/");
  const total = await page.evaluate(
    () =>
      Array.from(document.querySelectorAll("a, button, input, summary")).filter((node) => {
        const element = node as HTMLElement;
        return (
          element.tabIndex >= 0 &&
          Boolean(element.offsetWidth || element.offsetHeight || element.getClientRects().length)
        );
      }).length,
  );
  const reached = new Set<string>();
  for (let i = 0; i < total * 2 + 4; i += 1) {
    await page.keyboard.press("Tab");
    const item = await page.evaluate(() => {
      const node = document.activeElement as HTMLElement | null;
      if (!node || node === document.body) return "";
      return String(
        Array.from(document.querySelectorAll("a, button, input, summary")).indexOf(node),
      );
    });
    if (item) reached.add(item);
  }
  expect(reached.size).toBeGreaterThanOrEqual(total - 1);
});

test("landing passes serious and critical axe checks and captures RTL breakpoints", async ({
  page,
}) => {
  await page.goto("/");
  const result = await new AxeBuilder({ page }).analyze();
  expect(
    result.violations.filter((item) => item.impact === "serious" || item.impact === "critical"),
  ).toEqual([]);
  for (const width of [360, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
      .toBe(true);
    await page.screenshot({ path: `test-results/noor-landing-${width}.png`, fullPage: true });
  }
});
