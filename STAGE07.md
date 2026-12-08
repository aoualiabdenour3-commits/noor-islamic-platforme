# NOOR Stage 07: Storage and Content Management

## Implemented

- Added review metadata, content asset records, and review-event history for
  stories and lessons.
- Added admin-only, atomic draft creation and editing RPCs for bilingual Arabic
  and English content. Editing a submitted item returns it to draft so it must
  be reviewed again.
- Added submit-for-review and publish RPCs. Publishing requires review status,
  a non-empty text source reference, reviewer identity, and review timestamp.
  A contributor cannot publish their own content; database triggers block
  direct publication and edits to already-published content.
- Added a bilingual admin page for drafting, editing, reviewing, and publishing
  stories and lessons, and uploading story illustrations.
- Added browser-side media validation, image resizing/WebP conversion, safe
  object paths, upload metadata, and signed-URL support. Supabase bucket limits
  and RLS remain the authoritative access controls.
- Made `noor-public-content` a private bucket. Its objects are readable through
  Storage only when the asset is associated with published, non-sample content.
  Draft files are not publicly fetchable. The private-content and user-content
  buckets remain private.
- Added pagination and language filtering for published stories.

## Local verification

- `npm run typecheck` — passed.
- `npm run test` — passed (11 tests, including media validation).
- `npm run build` — passed.
- SQL checks were updated, but not run against a live Supabase project.

## Required Supabase verification

The migrations have **not** been applied or verified against the live project
in this session, so Stage 07 is not yet confirmed complete.

1. Apply any unapplied migrations from `202612080009_security_hardening.sql`
   and `202612080010_cms_review_workflow.sql` in order. Never replay a migration
   that the remote project already recorded as applied.
2. Run `supabase/tests/database_checks.sql` and
   `supabase/tests/security_checks.sql` in the SQL Editor.
3. Sign in as a designated `super_admin` or `content_editor`, create a draft
   with sources, upload an illustration, and submit it for review. Have a
   different editor verify its sources and publish it.
4. As an anonymous visitor, verify the draft asset cannot be fetched, and that
   the published asset can. Verify anonymous users cannot read asset metadata.
5. As a normal authenticated user, verify admin RPCs and bucket writes/deletes
   are denied. Repeat with a second user to check private-object isolation.
6. Confirm a reviewer can see both translations and source references, and
   that editing a review-stage item resets it to draft.

The SQL catalog checks are structural; they do not prove cross-user access
behavior. Do not treat Stage 07 as security-reviewed until the access tests
above have been performed on the configured Supabase project.
