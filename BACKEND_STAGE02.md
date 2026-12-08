# NOOR Stage 02 — Supabase Infrastructure

## Architecture

The existing React application remains local-first. Supabase is optional and is
enabled only when `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` are
present. Without those values, the application uses the existing local-only
features and the auth route reports configuration status.

No Supabase database schema or migration is created in this stage. Database,
RLS, and SQL migration work belongs to Stage 03.

## Supabase client

`src/lib/supabase.ts` creates one browser client with persistent sessions,
automatic token refresh, and URL-session detection. It deliberately rejects a
service-role key or missing publishable configuration.

Only `VITE_SUPABASE_*` variables are available to browser code. Copy
`.env.example` to `.env.local` for local development.

## Authentication

The foundation includes:

- Email/password login.
- Email/password registration.
- Email verification callbacks.
- Password recovery callbacks.
- Persistent sessions.
- Password updates.
- Account display-name metadata.
- Sign out.
- A protected `/account` route.

Routes:

- `/auth`
- `/auth/signup`
- `/auth/reset`
- `/auth/callback`
- `/account`

The public landing page and existing dashboard remain available without an
account. Account features should be optional until database synchronization is
implemented in later stages.

## Service modules

Reusable backend code is under `src/services/backend/`:

- `auth.ts`: authentication operations.
- `profile.ts`: auth user metadata and identity helpers.
- `storage.ts`: private uploads and signed/public media URLs.
- `errors.ts`: normalized frontend-facing backend errors.
- `index.ts`: service exports.

The storage module defines the operation layer but does not create or assume
Supabase buckets.

## Storage

Recommended private buckets for Stage 03 or later:

- `noor-story-media`
- `noor-learning-media`
- `noor-user-content` for explicitly user-owned uploads

Recommended public bucket only if needed:

- `noor-public-content`

Creation of buckets and RLS policies remains outside Stage 02.

## Security

- The frontend uses only the Supabase publishable key.
- No service-role key is stored or referenced.
- Admin operations must be enforced with RLS and server-side authorization.
- Frontend route protection is not a security boundary.
- Password reset and verification redirects use the current frontend origin.
- Storage operations must use authenticated users and bucket RLS in Stage 03.

## Netlify

`netlify.toml` builds `npm run build`, publishes `dist`, and applies the SPA
fallback. Configure these environment variables in Netlify:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

Use separate Supabase projects or branches for development and production.
Add the production Netlify URL to Supabase Auth redirect allowlists.
