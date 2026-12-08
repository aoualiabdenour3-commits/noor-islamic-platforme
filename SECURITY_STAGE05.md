# NOOR Stage 05 — Security and Privacy

## Applied safeguards

- Supabase publishable key only in browser configuration.
- RLS migration for private identity, prayer, bookmark, progress, and learning
  data.
- Public learning policies expose only published, non-sample content.
- Editors can manage content only after an approved role exists.
- Users cannot create or modify `app_admin_roles`.
- Storage buckets are separated into public, private, and user-owned assets.
- Storage bucket MIME types and size limits are configured.
- Netlify security headers include CSP, frame denial, MIME sniffing protection,
  referrer policy, and permissions policy.
- Password UI requires length, lower/uppercase, and digit.
- Auth callback and account routes preserve session state.
- Account deletion uses an Edge Function and a service-role key that is never
  shipped to the browser.

## Manual security checks

1. Apply migration `202612080009_security_hardening.sql` in Supabase SQL Editor.
2. Deploy `delete-account`:
   `npx supabase functions deploy delete-account`
3. Confirm Supabase Edge Function secrets:
   `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
4. Run `supabase/tests/security_checks.sql`.
5. Test anonymous, normal user, editor, and super-admin sessions separately.

Supabase provides Edge runtime service-role environment variables; do not copy
those values into `.env.local`, `VITE_*`, or Netlify public variables.

## Privacy

- Public visitors do not require an account.
- Prayer geolocation is opt-in and coordinates are sent only to the configured
  prayer calculation provider.
- Profile and preferences should be the minimum fields needed.
- Learning history should not expose public activity.
- Admin audit logs must remain restricted.
- Account deletion removes the auth user and private storage folder.
- Database cascade rules delete private profile/preferences/records.

Children's accounts or supervised profiles require an additional legal/privacy
review, including parental consent and data-retention policy, before activation.

## Verification status

Verified:

- Email authentication is enabled.
- Email confirmation is enabled in project settings.
- Signup is enabled.
- Public/no-secret-key repository scan found no service-role key.
- `profiles` and `user_preferences` exist.

Not yet verified:

- Stage 03 policies against live tables where Quran/learning migrations are
  incomplete.
- Storage policies after migration 9.
- Anonymous/authenticated cross-user reads and writes.
- Editor/admin role behavior.
- Edge account-deletion behavior.
- CSP compatibility with all fonts, providers, and Netlify assets.
