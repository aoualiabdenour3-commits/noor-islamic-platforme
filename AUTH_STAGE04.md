# NOOR Stage 04 — Supabase Authentication

## Implementation

NOOR now uses Supabase Auth for:

- Email/password registration
- Email/password login
- Sign out
- Password reset
- Recovery callbacks
- Persistent browser sessions
- Session restoration
- Authenticated account metadata
- Protected dashboard/account routes

The public landing, Quran, learning, prayer, and recitation surfaces remain
available without an account. Personal dashboard and account routes require a
Supabase session.

## Registration validation

Registration validates:

- Display name: at least 2 characters, maximum 30 characters
- Email format
- Password: at least 8 characters
- Confirm-password match
- Preferred language: Arabic or English

Supabase remains responsible for duplicate-account checks, password policy
enforcement, and secure credential handling. Email confirmation is disabled:
registration must return an active session and the UI immediately opens the
dashboard. A missing session is shown as an authentication error, never as a
request to check email.

## Profile synchronization

`AccountPage` updates:

- Supabase Auth display-name metadata
- Supabase Auth preferred-language metadata
- `profiles.preferred_language`
- `user_preferences`

When Stage 03 database tables are not deployed, profile database calls degrade
without making the auth session invalid. The noor browser storage remains a
fallback for existing local features.

## Session behavior

`AuthContext` restores `getSession()` after refresh and listens to
`onAuthStateChange`. `ProtectedRoute` waits for session loading, redirects to
`/auth`, and preserves the requested private route in navigation state.

## Supabase manual configuration

For local Supabase, `supabase/config.toml` disables email confirmations.
For the hosted project, apply these settings in Supabase Dashboard > Authentication:

1. Enable Email provider.
2. Disable **Confirm email** (`mailer_autoconfirm=true`) so registration
   immediately authenticates users.
3. Keep password recovery enabled; password reset continues to use Supabase's
   one-time recovery token. Welcome messages are sent separately by the
   `welcome-email` Edge Function after signup succeeds.
4. Disable other automatic auth email notifications, including password-change
   notifications. Set all `mailer_notifications_*_enabled` settings to `false`
   for password changed, email changed, phone changed, MFA factor enrolled or
   unenrolled, and identity linked or unlinked. Local config disables all these
   Supabase security notification types; mirror those settings in the hosted
   project.
5. Add redirect URLs:
   - `http://localhost:5173/auth/callback`
   - Production Netlify URL + `/auth/callback`
6. Add the password-reset redirect using the same callback URL with
   `?mode=recovery`.
7. Configure a verified SMTP provider for password recovery and confirm Site
   URL uses the production origin. Configure the Resend secrets for the
   `welcome-email` Edge Function as documented in [`supabase/README.md`](supabase/README.md).
8. Apply Stage 03 migrations before testing profile/database synchronization.

The hosted project's Auth settings are not changed by SQL migrations or by the
local `config.toml`; a project operator must apply them in its Dashboard. Verify
the hosted settings and email logs before release.

Do not configure or expose a Supabase service-role key in Vite or Netlify.
