# NOOR Stage 08: administration

The admin UI is role-gated in the application and protected again by database
RLS, security-definer RPC checks, and server-side Auth Admin API checks.
Administrator roles are assigned only by an authorized database operator.

## Apply and deploy

1. Apply migrations `202612080011_admin_dashboard.sql` and
   `202612080012_content_management.sql` after migrations 001–010.
2. Deploy the Edge Function:

   ```sh
   npx supabase functions deploy admin-users
   ```

3. Ensure the function environment has `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and
   `SUPABASE_SERVICE_ROLE_KEY`. Supabase supplies project URL and keys to
   functions by default; if configuring secrets manually, set the service-role
   key only with Supabase's server-side secret manager.
4. Create the first admin role only after the account exists. Confirm the
   account UUID from the Auth dashboard before running:

   ```sql
   insert into public.app_admin_roles (user_id, role)
   values ('<verified-auth-user-id>', 'super_admin');
   ```

   Never expose role assignment as a client action.

5. Run `supabase/tests/database_checks.sql` and
   `supabase/tests/security_checks.sql` in the SQL Editor.

## Implemented areas

- `/admin`: live counts for registered users, stories by publication state,
  lessons, and categories. Active-user analytics are deliberately omitted.
- `/admin/users`: paginated account list and suspension/restore. Only a
  super-admin may use the endpoint; self-suspension and actions against any
  administrator account are rejected.
- `/admin/content`: bilingual story/lesson drafts, category assignment,
  review/publication, status filtering, archive, and unpublish.
- `/admin/activities`: bilingual activity configuration, lesson association,
  independent review, publication, archive, and unpublish.
- `/admin/categories`: create, edit, order, activate, and deactivate categories.
- `/admin/quran`: manage Surah metadata, reciters, and HTTPS audio references.
  Quran ayah text is never edited by the UI and is read-only to browser roles.
- `/admin/logs`: paginated, minimal administrative audit events.

## Required live verification

Run these checks using separate real accounts and the deployed Supabase project.
The SQL checks verify database privileges and RLS structure, but do not replace
the role-based live checks below.

| Actor              | Check                                                                         | Expected result                                                                                                      |
| ------------------ | ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Anonymous          | Open `/admin` and call admin RPCs                                             | Redirect/deny; RPC calls fail                                                                                        |
| Normal user        | Open each admin route; call dashboard and user-list RPCs                      | Denied; no private account list or audit log access                                                                  |
| Normal user        | Attempt writes to `quran_ayahs`, `app_admin_roles`, and `admin_activity_logs` | Rejected by database privileges/RLS                                                                                  |
| Content editor     | Open content, category, Quran metadata pages and edit records                 | Allowed                                                                                                              |
| Content editor     | Open user management or modify Quran ayah text                                | Denied                                                                                                               |
| Moderator          | View overview and audit log; attempt content writes                           | Read-only overview/log access; content writes denied                                                                 |
| Super-admin        | Search users, suspend a normal test account, then restore it                  | Auth Admin API updates account; audit event is recorded                                                              |
| Super-admin        | Attempt self-suspension or suspension of another admin                        | Rejected                                                                                                             |
| Super-admin/editor | Publish, unpublish, archive, and restore test content                         | Status and review history update; public readers see only published content                                          |
| Super-admin/editor | Create, edit, submit, and review bilingual learning activities                | Direct table writes are denied; checked RPCs enforce bilingual data, independent review, and published parent lesson |
| Arabic/English     | Use admin pages in both languages on mobile and desktop                       | Correct labels, RTL/LTR forms, and responsive tables                                                                 |

Do not treat the dashboard as production-verified until migrations and the
live access checks above have succeeded. The repository implementation alone
cannot establish the live Supabase project's state.

## Verification report

- Passed locally: `npm run typecheck`, `npm run build`, `npm run test`
  (3 files, 11 tests), targeted Prettier checks, and `git diff --check`.
- ESLint could not start: the installed `zod` package is missing
  `zod/v4/classic/external.cjs`, which is required while loading the
  `eslint-plugin-react-hooks` configuration.
- Not run: live migrations, SQL structural checks, Edge Function deployment,
  or anonymous/normal-user/admin integration tests. This checkout has no
  `psql`, Supabase CLI, or confirmed remote Supabase connection available.
