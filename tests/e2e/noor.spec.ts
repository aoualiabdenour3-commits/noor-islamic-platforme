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
          verses: Array.from({ length: 60 }, (_, i) => ({
            id: i + 1,
            verse_number: i + 1,
            verse_key: `${url.pathname.split("/").pop()}:${i + 1}`,
            text_uthmani: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ",
            page_number: Math.floor(i / 8) + 1,
            translations: [{ text: "In the name of Allah, the Most Merciful." }],
          })),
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

test("landing renders without Quran or AlAdhan requests", async ({ page }) => {
  const external: string[] = [];
  page.on("request", (request) => {
    if (/quran\.com|aladhan\.com/.test(request.url())) external.push(request.url());
  });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: "ادعم نور" })).toHaveAttribute(
    "href",
    "https://www.da3amni.com/toji16dz/tip",
  );
  await expect.poll(() => external).toEqual([]);
});

test("landing language toggle switches UI direction and language", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Switch language to English" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Quran");
});

test("get started opens the existing dashboard", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "ابدأ الآن" }).first().click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { name: /السلام عليكم/ })).toBeVisible();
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
