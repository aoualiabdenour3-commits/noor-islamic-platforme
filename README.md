# Noor (نور)

Noor is a responsive, installable Islamic application MVP built with React,
TypeScript, Vite, Tailwind CSS, React Router, and Lucide icons. The interface is
Arabic-first and RTL, with an emerald, cream, and gold visual theme.

## Features

- Responsive home dashboard and navigation for Quran, learning, prayer, and profile
- Directory of all 114 Surahs with Arabic names and Makki/Madani classifications
- Mushaf-style Quran reader with a two-page book spread on wider screens
- Tap, swipe, and previous/next controls for page turning and Surah navigation
- Arabic Uthmani text and English translation from Quran.com
- Adjustable Arabic text size, verse bookmarks, and locally saved reading progress
- Reciter selection and chapter audio when recordings are available from Quran.com
- AlAdhan prayer times with opt-in location, Algerian city choices, local caching,
  calculation settings, minute adjustments, and local prayer check-ins
- Islamic stories, daily duas, and educational cards
- Theme preference, profile settings, and localStorage persistence
- Installable PWA with an offline app-shell fallback

## Quran and audio content

Noor uses [Quran.com](https://quran.com/developers) for Surah metadata, Arabic text,
English translation, reciters, and chapter recordings. Recording availability varies
by reciter and Surah. If the provider returns no recording, Noor shows an unavailable
state; it never fabricates or pretends to play an audio URL.

Prayer times use AlAdhan calculation method 19 by default and the selected city or
user-approved device coordinates. Calculations may differ from a local mosque's
official timetable; compare with local guidance. Locations and cached timings remain
in browser localStorage, while coordinates are sent to AlAdhan to calculate timings.

## Run locally

```bash
npm install
npm run dev
```

Open the local URL printed by Vite.

## Production build

```bash
npm run build
npm run preview
```

The PWA service worker is registered in production builds only.

## Local storage

The app stores preferences, bookmarks, reading progress, favorites, and today's
prayer check-ins in browser localStorage under `noor.*` keys. No account or backend
is required for this MVP.

## Project structure

- `src/components` — navigation, application shell, page-flip reader, and player
- `src/contexts` — application state and local-storage-backed services
- `src/data` — educational content, duas, and stories
- `src/pages` — routed application screens
- `src/services` — Quran and prayer APIs, timing calculations, and local-storage adapters
- `src/types.ts` — shared TypeScript types
