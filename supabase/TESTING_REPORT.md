# NOOR Database Stage 03 Testing Report

## Automated results

At implementation time, no migration can be executed using the public
publishable key. It is also not appropriate to execute a service-role migration
through Vite or Netlify.

The following files provide the migration and structural verification artifacts:

- `migrations/202612080001_initial_extensions.sql` through
  `migrations/202612080008_updated_at_triggers.sql`
- `seed.sql`
- `tests/database_checks.sql`

## Required manual test matrix

Run after migrations in the Supabase SQL Editor or a development project:

| Test | Expected result |
|---|---|
| Apply migrations in filename order | No duplicate objects or SQL errors |
| Run seed.sql | Categories and public settings exist |
| Query `pg_policies` | Every public table has RLS or explicitly checked exemptions |
| Anonymous profile query | No private rows returned |
| Anonymous published story query | Only published, non-sample rows returned |
| Authenticated own bookmark insert/select/delete | Own rows succeed |
| Authenticated cross-user bookmark read/write | Rejected by RLS |
| Authenticated own reading-progress upsert | Succeeds |
| Authenticated cross-user progress update | Rejected |
| Authenticated own prayer preference | Succeeds |
| Authenticated cross-user prayer preference | Rejected |
| Ordinary authenticated user inserts app admin role | Rejected |
| Content editor writes draft/published content | Allowed only if role grant exists |
| Ordinary authenticated user writes published content | Rejected |
| Surah ID 115 insert | Rejected by check constraint |
| Duplicate bookmark insert | Rejected by unique constraint |
| Duplicate Surah/Ayah insert | Rejected by unique constraints |

## SQL Editor structural check

Run `supabase/tests/database_checks.sql` after migrations. It verifies all
expected tables exist and RLS is enabled.
