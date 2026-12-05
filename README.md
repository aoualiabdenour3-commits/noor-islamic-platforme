# Noor (نور)

Noor is an Arabic-first, responsive Quran and Islamic learning web app built with React 18, TypeScript, Vite, React Router, Tailwind CSS, and Lucide. It has a public bilingual landing page and a local-first application. The current app has **no accounts, registration, or sign-in**; the public calls to action open the existing dashboard.

## Features

- Arabic and English landing page and shared app navigation, with RTL/LTR direction switching
- Static, accessible dashboard preview on the landing page
- Quran directory and Uthmani reader, adjustable Arabic text, English/French translation choice, themes, line spacing, verse search, offline text for the last five opened Surahs, and verse bookmarks
- Quran audio with available reciters, resume position, pause/resume, and keyboard controls
- Local reading resume card and daily wird goal/progress/streak
- Verse copy/share and a downloadable share-card image
- Prayer times from AlAdhan, 58 Algerian wilayas, optional geolocation, Qibla bearing and device compass, Hijri date, countdown, check-ins, and opt-in reminders while the app is open
- Learning stories with source references, short quizzes, categorized adhkar, local tasbih counters, and educational cards
- Profile preferences, local bookmarks, privacy page, and a clear-data control
- PWA shell caching and responsive layout
- Support Noor link to the creator's Da3amni page; payments are handled by Da3amni, not Noor

Learning material is a short introduction, not a religious ruling. Review the release checklist in [`CONTENT_REVIEW.md`](CONTENT_REVIEW.md) with a qualified reviewer before publishing educational content.

## Routes

| Path           | Purpose                        | Indexing                            |
| -------------- | ------------------------------ | ----------------------------------- |
| `/`            | Public landing page            | Indexable                           |
| `/dashboard`   | Noor dashboard                 | Noindex (private/local app surface) |
| `/quran`       | Surah directory and search     | Indexable                           |
| `/quran/:id`   | Quran reader                   | Noindex                             |
| `/learn`       | Learning resources             | Indexable                           |
| `/prayer`      | Prayer times and check-ins     | Noindex                             |
| `/recitations` | Recitation browser             | Noindex                             |
| `/profile`     | Local profile and preferences  | Noindex                             |
| `/privacy`     | Privacy and storage disclosure | Noindex                             |
| `*`            | Arabic not-found page          | Noindex                             |

## Local data and privacy

Noor does not create accounts. Preferences and progress stay in this browser. The active `localStorage` keys are `noor.language`, `noor.darkMode`, `noor.displayName`, `noor.bookmarks`, `noor.progress`, `noor.prayers`, `noor.favorites`, `noor.fontSize`, `noor.audioResume`, `noor.prayerTimesCache`, `noor.prayerLocation`, `noor.prayerMethod`, `noor.prayerAdjustments`, `noor.wird`, `noor.showTranslation`, `noor.translationLanguage`, `noor.lineHeight`, `noor.readerTheme`, `noor.prayerReminderSettings`, `noor.prayerReminded`, and `noor.adhkarProgress`.

The Quran offline cache uses IndexedDB (`noor-quran-offline`) for up to five Surahs. The service worker separately caches the app shell. “Clear my data” removes all `localStorage` keys beginning with `noor.`; browser-managed IndexedDB and service-worker caches can also be cleared from browser site settings.

Quran text, translations, reciter metadata, search results, and audio URLs come from [Quran.com](https://quran.com/developers). Prayer timings use [AlAdhan](https://aladhan.com/prayer-times-api). When a user selects a city or explicitly shares device location, its coordinates are sent to AlAdhan to calculate prayer times. The app contains no analytics, advertising, or tracking scripts. See `/privacy` for the user-facing disclosure.

## Development

```bash
npm install
npm run dev
```

## Checks

```bash
npm run typecheck
npm run build
npm run test
npm run test:e2e
npm run lint
npm run format:check
npm run lighthouse
```

Playwright tests use Chromium. Install it with `npx playwright install chromium` when it is not already available. Lighthouse CI runs mobile audits for `/` and `/dashboard`; the dashboard is deliberately `noindex`, so Lighthouse reports a lower SEO score for that page even when its metadata is working as intended.

## Deployment

The build prerenders the landing page HTML and copies the PWA assets. Use the matching SPA fallback for your host:

- Netlify-compatible static hosts: `public/_redirects`
- Vercel: root `vercel.json`

`seo-site.json` contains the single deployment-domain constant. Replace `https://example.com` with the canonical production origin before release. The build generates `public/robots.txt` and `public/sitemap.xml` from it.
