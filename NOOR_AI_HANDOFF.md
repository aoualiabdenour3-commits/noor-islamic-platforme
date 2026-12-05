# Noor — AI Project Handoff

Use this document as context when continuing work on the Noor project. The source of truth is the project code; inspect it before changing behavior.

## Project at a glance

Noor (نور) is an Arabic-first, responsive Quran and Islamic learning web app. It uses React 18, TypeScript, Vite, React Router, and locally stored browser data. The public landing page is bilingual Arabic/English and switches the page direction between RTL and LTR.

**Important product truth:** this version has no user accounts, registration, or sign-in. Landing page calls to action open `/dashboard`. Do not add authentication or claim that accounts exist unless the product owner asks and a real auth system is implemented.

## Main routes

- `/` — public landing page with product overview, feature links, FAQ, preview, privacy link, and Support Noor section.
- `/dashboard` — local app home.
- `/quran` and `/quran/:id` — Surah list/search and reader.
- `/recitations` — Quran audio.
- `/prayer` — prayer times and related tools.
- `/learn` — Islamic learning material.
- `/profile` — local profile/preferences/bookmarks and clear-data control.
- `/privacy` — privacy and browser-storage disclosures.
- Unknown routes — Arabic not-found page.

`src/App.tsx` defines route composition. `src/components/Shell.tsx` provides the shared app shell. App state is in `src/contexts/AppContext.tsx`; language dictionaries are in `src/i18n/ar.ts` and `src/i18n/en.ts`.

## Implemented capabilities

- Quran directory, text reader, Surah-name search, verse search, adjustable reading display, translations, themes, bookmarks, verse copy/share, and share-card image download.
- Quran audio controls with resume state and keyboard support.
- Reading resume and daily wird goals/progress/streak, stored locally.
- Prayer times, city selection for Algeria, optional location sharing, Qibla direction, Hijri date, reminders while the app is open, and prayer check-ins.
- Learning stories and short lessons, quizzes, adhkar categories, and local tasbih progress.
- Arabic/English interface, responsive design, privacy page, and local data-clearing action.
- PWA shell/offline support and offline caching of recently opened Quran text.
- Public donation/support section linking directly to the creator's Da3amni page: https://www.da3amni.com/toji16dz/tip. Payments are handled by Da3amni; Noor does not collect card details.
- Landing-page contour background. On desktop, the contour field rises into a soft hill that follows the mouse, and a click on the open background sends a brief ripple. No cursor graphic is drawn. Reduced-motion, data-saving, and small-screen modes remain static. The canvas is lazy-loaded and viewport-sized.

## Data and services

Noor does not create accounts. Browser preferences/progress are stored under these `localStorage` keys:

`noor.language`, `noor.darkMode`, `noor.displayName`, `noor.bookmarks`, `noor.progress`, `noor.prayers`, `noor.favorites`, `noor.fontSize`, `noor.audioResume`, `noor.prayerTimesCache`, `noor.prayerLocation`, `noor.prayerMethod`, `noor.prayerAdjustments`, `noor.wird`, `noor.showTranslation`, `noor.translationLanguage`, `noor.lineHeight`, `noor.readerTheme`, `noor.prayerReminderSettings`, `noor.prayerReminded`, and `noor.adhkarProgress`.

Quran text, translations, search, reciter metadata, and audio use Quran.com services. Prayer timing uses AlAdhan. If a user selects a city or explicitly shares device location, coordinates are sent to AlAdhan to calculate times. Quran offline text is stored in IndexedDB (`noor-quran-offline`); the service worker caches the app shell. The app currently includes no analytics or tracking scripts, as documented in the privacy page and README.

## Important files

- `src/pages/LandingPage.tsx`, `src/landing.css` — public landing page.
- `src/components/TopoBackground.tsx` — animated/parallax contour background.
- `src/components/LandingPreview.tsx` — static, accessible landing preview.
- `src/pages/ReaderPage.tsx`, `src/pages/QuranPage.tsx`, `src/services/quran.ts`, `src/services/quranOffline.ts` — Quran features.
- `src/pages/PrayerPage.tsx`, `src/services/prayer.ts` — prayer features.
- `src/pages/LearnPage.tsx`, `src/data/content.ts`, `CONTENT_REVIEW.md` — learning content and review checklist.
- `src/pages/PrivacyPage.tsx` — privacy disclosure.
- `src/app.css` — app styles; `src/landing.css` — landing styles.
- `public/sw.js`, `public/manifest.webmanifest` — PWA behavior.
- `README.md` — development, deployment, routes, data, and test notes.

## Development and checks

```bash
npm install
npm run dev
npm run typecheck
npm run build
npm run test
npm run test:e2e
npm run lint
npm run format:check
npm run lighthouse
```

Playwright uses Chromium. The existing automated suite covers landing network behavior, routes and refresh, audio resume, keyboard navigation, responsive RTL screenshots, and axe checks. At the last recorded full QA run, Playwright passed 9/9 tests; typecheck, unit tests, lint, formatting, and build also passed. The most recent production build after the mouse-parallax adjustment completed successfully. Lighthouse mobile scores recorded previously were: landing Performance 1.00, Accessibility 1.00, Best Practices 0.96, SEO 1.00; dashboard Performance 1.00, Accessibility 0.96, Best Practices 1.00, SEO 0.69. Dashboard is deliberately `noindex`, which lowers its Lighthouse SEO score.

## Before release

- Replace `https://example.com` in `seo-site.json` with the production domain, then rebuild so canonical URLs, sitemap, and robots metadata are correct.
- Have a qualified Islamic studies reviewer check the learning content and quiz accuracy. See `CONTENT_REVIEW.md`; do not present educational summaries as religious rulings.
- Re-run the full QA commands after making changes. Do not change the existing dashboard visual design or remove app features while working on the landing page.
- Keep privacy copy aligned with actual browser storage and external requests. Do not invent testimonials, usage statistics, or unsupported product claims.

## Suggested instruction for the next AI

You are continuing work on Noor, the existing React/Vite/TypeScript project described above. First inspect the relevant source and current git changes. Preserve existing behavior and branding. Do not invent authentication, backend services, claims, or religious content. Make requested changes directly in this project, then run the relevant checks and report the files changed, what you verified, and any remaining review items.
