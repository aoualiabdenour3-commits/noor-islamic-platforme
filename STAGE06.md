# NOOR Stage 06 — Core Feature Integration

## Implemented integrations

- Quran reading progress and bookmarks synchronize to Supabase when the
  authenticated user's private Quran tables exist.
- Quran surah metadata is synchronized opportunistically after provider fetch.
- Reading progress and bookmark service calls safely ignore missing Stage 03
  tables and remain fully local otherwise.
- Prayer location, calculation method, and adjustments synchronize to Supabase
  for authenticated users.
- Learning recently viewed stories and completed quizzes persist locally.
- Dashboard uses recently viewed/learning-progress local data where available.
- Learning stories support text search in Arabic or English UI state.
- Public `/quran`, `/learn`, `/prayer`, `/recitations`, and landing routes remain
  public; `/dashboard` and `/account` require authentication.

## Provider behavior

- Quran text, chapter metadata, reciters, and audio remain sourced from
  Quran.com.
- Prayer times remain sourced from AlAdhan.
- Learning stories remain authored/local content until approved Supabase
  content rows are available.
- No Quran verse text is generated or modified.

## Live database prerequisite

Before full server synchronization, apply:

- `202612080003_quran.sql`
- `202612080004_prayer.sql`
- `202612080005_learning_content.sql`
- `202612080007_rls_policies.sql`
- `202612080009_security_hardening.sql`

The frontend already handles missing tables with local fallback.

## Verification

- `npm run typecheck`: passed
- `npm run test`: passed
- `npm run build`: passed
- Learning page search rendered and was manually inspected.
- Unauthenticated dashboard redirected to `/auth`.
