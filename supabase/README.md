# NOOR Supabase Database

Stage 03 adds the PostgreSQL schema, constraints, indexes, seed categories,
and RLS policies for NOOR.

## Apply migrations

Email confirmation and password-recovery behavior are Auth configuration, not
database migrations. Local Supabase uses `config.toml`; hosted-project settings
must be applied in the Supabase Dashboard. See [`../AUTH_STAGE04.md`](../AUTH_STAGE04.md)
for the required no-confirmation setup and email-notification restrictions.
The local config turns off confirmation and all security-notification emails.
The application sends password-recovery requests through Supabase Auth and
invokes a separate welcome-email Edge Function only after successful signup.

The public publishable key cannot create database objects or seed protected
tables. Use the Supabase Dashboard SQL Editor or an authenticated Supabase CLI
session that has project access.

In the Supabase Dashboard:

1. Open SQL Editor.
2. Run each file in `migrations/` strictly in filename order.
3. Run `seed.sql` once after migrations.
4. Run `tests/database_checks.sql`.

Supabase CLI alternative:

```bash
npx supabase link --project-ref zeophwedwvebkuclnocg
npx supabase db push
npx supabase db seed
```

Do not expose or place the service-role key in a Vite or Netlify environment
variable. Use it only in a trusted migration or Edge Function environment.

## Migration list

1. `202612080001_initial_extensions.sql`
2. `202612080002_identity.sql`
3. `202612080003_quran.sql`
4. `202612080004_prayer.sql`
5. `202612080005_learning_content.sql`
6. `202612080006_admin_settings.sql`
7. `202612080007_rls_policies.sql`
8. `202612080008_updated_at_triggers.sql`
9. `202612080009_security_hardening.sql`
10. `202612080010_cms_review_workflow.sql`
11. `202612080011_admin_dashboard.sql`
12. `202612080012_content_management.sql`
13. `202612080013_user_activity_heatmap.sql`
14. `202612080014_profile_avatars.sql`
15. `202612090001_welcome_email.sql`

Stage 05, Stage 07, and Stage 08 database checks are in
`tests/security_checks.sql`.
Apply migrations only once and in filename order. If a migration was already
applied to a remote project, do not replay it; inspect the live schema and apply
any needed correction as a new migration.

## Quran import

The migrations intentionally contain no Quran verse text and `seed.sql`
contains no Quran text or ayah rows.

The Quran tables are ready for a later verified import:

- `quran_surahs`
- `quran_ayahs`
- `quran_reciters`
- `quran_audio_references`

Use Quran.com or another licensed, verified provider. Record provider IDs and
source metadata in `provider_metadata`. Do not generate or interpolate Quran
text from application code.

## Administration

No admin role is assigned automatically. A database operator can insert an
approved role into `app_admin_roles` only after the user's account exists.
Users cannot insert or update their own role through RLS.

Example SQL, not a migration, for an approved operator:

```sql
insert into public.app_admin_roles (user_id, role)
values ('<verified-auth-user-id>', 'content_editor');
```

## Stage 08 administration

See [`../ADMIN_STAGE08.md`](../ADMIN_STAGE08.md) for dashboard permissions,
Edge Function deployment, and the required normal-user/admin verification
matrix. The `admin-users` Edge Function needs the Supabase service-role key only
in its server-side environment; never put it in a `VITE_*` setting.

## Profile activity heatmap

Apply `202612080013_user_activity_heatmap.sql` to enable the profile heatmap.
The authenticated user's records are read through own-row RLS and written only
through `record_my_activity`; browser roles cannot update or delete recorded
events. The RPC applies idempotency keys and centralized activity weights.

The app records forward Quran page progress, completed daily Quran goals,
explicitly checked prayers, and lessons completed by a correct reflection
answer. Re-opening a page, repeating an already-counted daily action, or
re-answering a completed lesson does not add another event. The current adhkar
counter has no defined session-completion action, so taps are not counted as
completed adhkar sessions. No historical activity is backfilled from browser
storage.

## Profile avatars

The avatar picker stores a validated, deterministic configuration in the
authenticated user's existing `profiles.account_settings` JSON object. Apply
`202612080014_profile_avatars.sql` to enable the owner-authenticated save RPC;
profile row-level security continues to restrict access to the current user.
Guest-mode avatars are saved only in that browser's local storage.

## Welcome emails

The welcome email is sent by the authenticated `welcome-email` Edge Function
using Resend. It is requested only after signup returns a session; the request
runs independently of dashboard navigation. A private database record and
Resend idempotency key prevent duplicate welcome emails for an account.
Password-reset emails continue through Supabase Auth and are unaffected.

## Noor OTP password recovery

The app uses Supabase Auth's supported recovery OTP flow: `resetPasswordForEmail`
sends the configured recovery template, the app verifies the six-digit token with
`verifyOtp({ type: 'recovery' })`, then calls `auth.updateUser({ password })`.
Copy `supabase/templates/recovery.html` into Supabase Dashboard → Authentication
→ Email Templates → Reset Password. Set the sender name to `Noor Platform`,
configure a verified custom SMTP provider and authorized sender domain, and set
the Auth email OTP expiry/rate limits in Authentication → Settings. SMTP
credentials are configured in Supabase, never in frontend code.

Before deploying, verify a sender domain in Resend, then configure these
Edge Function secrets (replace the example values):

```bash
npx supabase secrets set \
  RESEND_API_KEY=re_your_server_side_key \
  WELCOME_EMAIL_FROM='Noor <welcome@your-verified-domain>' \
  WELCOME_EMAIL_APP_URL='https://your-noor-site.example'
npx supabase functions deploy welcome-email
```

Never use a `VITE_` variable for `RESEND_API_KEY`. The Edge Function checks
the current Supabase user and email, chooses Arabic or English from signup
metadata, and records the provider result. Actual delivery requires the
function to be deployed and its sender domain and secrets to be configured.
