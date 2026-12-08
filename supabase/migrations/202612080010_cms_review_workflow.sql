-- Stage 07: Islamic content review, provenance, assets, and pagination support.

alter table public.learning_stories
  add column if not exists author_name text,
  add column if not exists contributor_id uuid references auth.users(id) on delete set null,
  add column if not exists reviewer_id uuid references auth.users(id) on delete set null,
  add column if not exists reviewed_at timestamptz,
  add column if not exists review_notes text,
  add column if not exists primary_language text not null default 'ar'
    constraint learning_stories_primary_language_check
    check (primary_language in ('ar', 'en')),
  add column if not exists publication_notes text;

alter table public.learning_lessons
  add column if not exists author_name text,
  add column if not exists contributor_id uuid references auth.users(id) on delete set null,
  add column if not exists reviewer_id uuid references auth.users(id) on delete set null,
  add column if not exists reviewed_at timestamptz,
  add column if not exists review_notes text,
  add column if not exists primary_language text not null default 'ar'
    constraint learning_lessons_primary_language_check
    check (primary_language in ('ar', 'en')),
  add column if not exists publication_notes text;

update public.learning_stories
set contributor_id = created_by
where contributor_id is null and created_by is not null;

update public.learning_lessons
set contributor_id = created_by
where contributor_id is null and created_by is not null;

create table public.content_assets (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null
    constraint content_assets_entity_type_check
    check (entity_type in ('story', 'lesson', 'activity', 'category')),
  entity_id uuid not null,
  bucket_id text not null
    constraint content_assets_bucket_check
    check (bucket_id in ('noor-public-content', 'noor-private-content')),
  object_path text not null,
  asset_type text not null
    constraint content_assets_asset_type_check
    check (asset_type in ('cover', 'illustration', 'worksheet', 'audio', 'document', 'other')),
  mime_type text not null,
  constraint content_assets_mime_type_check
    check (mime_type in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')),
  size_bytes bigint not null
    constraint content_assets_size_check check (size_bytes between 1 and 10485760),
  alt_text_ar text,
  alt_text_en text,
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (bucket_id, object_path)
);

create table public.content_review_events (
  id bigint generated always as identity primary key,
  entity_type text not null
    constraint content_review_entity_type_check
    check (entity_type in ('story', 'lesson', 'activity')),
  entity_id uuid not null,
  from_status publishing_status,
  to_status publishing_status not null,
  actor_id uuid not null references auth.users(id) on delete cascade,
  notes text,
  created_at timestamptz not null default now()
);

create index content_assets_entity_idx
  on public.content_assets (entity_type, entity_id);
create index content_review_events_entity_idx
  on public.content_review_events (entity_type, entity_id, created_at desc);
create index learning_stories_status_category_idx
  on public.learning_stories (publishing_status, category_id, published_at desc);
create index learning_lessons_status_category_idx
  on public.learning_lessons (publishing_status, category_id, published_at desc);

drop trigger if exists set_updated_at_content_assets on public.content_assets;
create trigger set_updated_at_content_assets
  before update on public.content_assets
  for each row execute function public.set_updated_at();

alter table public.content_assets enable row level security;
alter table public.content_review_events enable row level security;

drop policy if exists content_assets_public_read on public.content_assets;

create policy content_assets_editor_read
  on public.content_assets for select
  to authenticated
  using (public.is_noor_editor());

create policy content_assets_editor_write
  on public.content_assets for all
  to authenticated
  using (public.is_noor_editor())
  with check (public.is_noor_editor() and created_by = auth.uid());

create policy content_review_events_editor_read
  on public.content_review_events for select
  to authenticated
  using (public.is_noor_editor());

revoke all on public.content_assets from public, anon;
grant select, insert, update, delete on public.content_assets to authenticated;
revoke all on public.content_review_events from public, anon, authenticated;
grant select on public.content_review_events to authenticated;

create or replace function public.submit_story_for_review(
  story_id uuid,
  notes text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  prior publishing_status;
begin
  select publishing_status into prior
  from public.learning_stories
  where id = story_id
  for update;
  if prior is null then raise exception 'Story not found'; end if;
  if prior not in ('draft', 'review') then
    raise exception 'Only draft or review content can be submitted';
  end if;
  if not public.is_noor_editor() then
    raise exception 'Editor permission required';
  end if;

  update public.learning_stories
  set publishing_status = 'review',
      review_notes = nullif(trim(coalesce(notes, '')), ''),
      updated_at = now()
  where id = story_id;

  insert into public.content_review_events (
    entity_type, entity_id, from_status, to_status, actor_id, notes
  ) values (
    'story', story_id, prior, 'review', auth.uid(), nullif(trim(coalesce(notes, '')), '')
  );
end;
$$;

create or replace function public.create_story_draft(
  content_slug text,
  story_age_group text,
  primary_language text,
  title_ar text,
  body_ar text,
  title_en text,
  body_en text,
  source_refs jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  created_id uuid;
begin
  if not public.is_noor_editor() then
    raise exception 'Editor permission required';
  end if;
  if content_slug is null
    or content_slug !~ '^[a-z0-9]+([a-z0-9-]*[a-z0-9])?$'
    or char_length(content_slug) > 100 then
    raise exception 'A valid lowercase slug is required';
  end if;
  if story_age_group is null or story_age_group not in ('children', 'teen', 'adult', 'all')
    or primary_language is null or primary_language not in ('ar', 'en') then
    raise exception 'Invalid age group or primary language';
  end if;
  if nullif(trim(title_ar), '') is null or nullif(trim(body_ar), '') is null
    or nullif(trim(title_en), '') is null or nullif(trim(body_en), '') is null then
    raise exception 'Arabic and English titles and content are required';
  end if;
  if source_refs is null
    or jsonb_typeof(source_refs) is distinct from 'array' then
    raise exception 'Source references must be an array of at most 20 items';
  end if;
  if jsonb_array_length(source_refs) > 20 then
    raise exception 'Source references must be an array of at most 20 items';
  end if;
  if exists (
    select 1 from jsonb_array_elements(source_refs) as source_items(reference)
    where jsonb_typeof(reference) is distinct from 'string'
      or nullif(trim(reference #>> '{}'), '') is null
  ) then
    raise exception 'Each source reference must be non-empty text';
  end if;

  insert into public.learning_stories (
    slug, age_group, primary_language, source_references, created_by, contributor_id
  ) values (
    content_slug, story_age_group, primary_language, source_refs, auth.uid(), auth.uid()
  ) returning id into created_id;

  insert into public.story_translations (story_id, language, title, body)
  values
    (created_id, 'ar', trim(title_ar), trim(body_ar)),
    (created_id, 'en', trim(title_en), trim(body_en));

  return created_id;
end;
$$;

create or replace function public.update_story_draft(
  story_id uuid,
  content_slug text,
  story_age_group text,
  requested_primary_language text,
  title_ar text,
  body_ar text,
  title_en text,
  body_en text,
  source_refs jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  prior publishing_status;
begin
  if not public.is_noor_editor() then
    raise exception 'Editor permission required';
  end if;
  select publishing_status into prior
  from public.learning_stories
  where id = story_id
  for update;
  if prior is null or prior not in ('draft', 'review') then
    raise exception 'Only draft or review stories can be edited';
  end if;
  if content_slug is null
    or content_slug !~ '^[a-z0-9]+([a-z0-9-]*[a-z0-9])?$'
    or char_length(content_slug) > 100 then
    raise exception 'A valid lowercase slug is required';
  end if;
  if story_age_group is null or story_age_group not in ('children', 'teen', 'adult', 'all')
    or requested_primary_language is null or requested_primary_language not in ('ar', 'en') then
    raise exception 'Invalid age group or primary language';
  end if;
  if nullif(trim(title_ar), '') is null or nullif(trim(body_ar), '') is null
    or nullif(trim(title_en), '') is null or nullif(trim(body_en), '') is null then
    raise exception 'Arabic and English titles and content are required';
  end if;
  if source_refs is null
    or jsonb_typeof(source_refs) is distinct from 'array' then
    raise exception 'Source references must be an array of at most 20 items';
  end if;
  if jsonb_array_length(source_refs) > 20 then
    raise exception 'Source references must be an array of at most 20 items';
  end if;
  if exists (
    select 1 from jsonb_array_elements(source_refs) as source_items(reference)
    where jsonb_typeof(reference) is distinct from 'string'
      or nullif(trim(reference #>> '{}'), '') is null
  ) then
    raise exception 'Each source reference must be non-empty text';
  end if;

  update public.learning_stories
  set slug = content_slug,
      age_group = story_age_group,
      primary_language = requested_primary_language,
      source_references = source_refs,
      publishing_status = 'draft',
      reviewer_id = null,
      reviewed_at = null,
      review_notes = null,
      updated_at = now()
  where id = story_id;

  insert into public.story_translations (story_id, language, title, body)
  values
    (story_id, 'ar', trim(title_ar), trim(body_ar)),
    (story_id, 'en', trim(title_en), trim(body_en))
  on conflict (story_id, language) do update
  set title = excluded.title,
      body = excluded.body,
      updated_at = now();

  if prior = 'review' then
    insert into public.content_review_events (
      entity_type, entity_id, from_status, to_status, actor_id, notes
    ) values (
      'story', story_id, 'review', 'draft', auth.uid(), 'Content edited; review must be repeated.'
    );
  end if;
end;
$$;

create or replace function public.submit_lesson_for_review(
  lesson_id uuid,
  notes text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  prior publishing_status;
begin
  select publishing_status into prior
  from public.learning_lessons
  where id = lesson_id
  for update;
  if prior is null then raise exception 'Lesson not found'; end if;
  if prior not in ('draft', 'review') then
    raise exception 'Only draft or review content can be submitted';
  end if;
  if not public.is_noor_editor() then
    raise exception 'Editor permission required';
  end if;

  update public.learning_lessons
  set publishing_status = 'review',
      review_notes = nullif(trim(coalesce(notes, '')), ''),
      updated_at = now()
  where id = lesson_id;

  insert into public.content_review_events (
    entity_type, entity_id, from_status, to_status, actor_id, notes
  ) values (
    'lesson', lesson_id, prior, 'review', auth.uid(), nullif(trim(coalesce(notes, '')), '')
  );
end;
$$;

create or replace function public.create_lesson_draft(
  content_slug text,
  lesson_age_group text,
  primary_language text,
  title_ar text,
  body_ar text,
  title_en text,
  body_en text,
  source_refs jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  created_id uuid;
begin
  if not public.is_noor_editor() then
    raise exception 'Editor permission required';
  end if;
  if content_slug is null
    or content_slug !~ '^[a-z0-9]+([a-z0-9-]*[a-z0-9])?$'
    or char_length(content_slug) > 100 then
    raise exception 'A valid lowercase slug is required';
  end if;
  if lesson_age_group is null or lesson_age_group not in ('children', 'teen', 'adult', 'all')
    or primary_language is null or primary_language not in ('ar', 'en') then
    raise exception 'Invalid age group or primary language';
  end if;
  if nullif(trim(title_ar), '') is null or nullif(trim(body_ar), '') is null
    or nullif(trim(title_en), '') is null or nullif(trim(body_en), '') is null then
    raise exception 'Arabic and English titles and content are required';
  end if;
  if source_refs is null
    or jsonb_typeof(source_refs) is distinct from 'array' then
    raise exception 'Source references must be an array of at most 20 items';
  end if;
  if jsonb_array_length(source_refs) > 20 then
    raise exception 'Source references must be an array of at most 20 items';
  end if;
  if exists (
    select 1 from jsonb_array_elements(source_refs) as source_items(reference)
    where jsonb_typeof(reference) is distinct from 'string'
      or nullif(trim(reference #>> '{}'), '') is null
  ) then
    raise exception 'Each source reference must be non-empty text';
  end if;

  insert into public.learning_lessons (
    slug, age_group, primary_language, source_references, created_by, contributor_id
  ) values (
    content_slug, lesson_age_group, primary_language, source_refs, auth.uid(), auth.uid()
  ) returning id into created_id;

  insert into public.lesson_translations (lesson_id, language, title, body)
  values
    (created_id, 'ar', trim(title_ar), trim(body_ar)),
    (created_id, 'en', trim(title_en), trim(body_en));

  return created_id;
end;
$$;

create or replace function public.update_lesson_draft(
  lesson_id uuid,
  content_slug text,
  lesson_age_group text,
  requested_primary_language text,
  title_ar text,
  body_ar text,
  title_en text,
  body_en text,
  source_refs jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  prior publishing_status;
begin
  if not public.is_noor_editor() then
    raise exception 'Editor permission required';
  end if;
  select publishing_status into prior
  from public.learning_lessons
  where id = lesson_id
  for update;
  if prior is null or prior not in ('draft', 'review') then
    raise exception 'Only draft or review lessons can be edited';
  end if;
  if content_slug is null
    or content_slug !~ '^[a-z0-9]+([a-z0-9-]*[a-z0-9])?$'
    or char_length(content_slug) > 100 then
    raise exception 'A valid lowercase slug is required';
  end if;
  if lesson_age_group is null or lesson_age_group not in ('children', 'teen', 'adult', 'all')
    or requested_primary_language is null or requested_primary_language not in ('ar', 'en') then
    raise exception 'Invalid age group or primary language';
  end if;
  if nullif(trim(title_ar), '') is null or nullif(trim(body_ar), '') is null
    or nullif(trim(title_en), '') is null or nullif(trim(body_en), '') is null then
    raise exception 'Arabic and English titles and content are required';
  end if;
  if source_refs is null
    or jsonb_typeof(source_refs) is distinct from 'array' then
    raise exception 'Source references must be an array of at most 20 items';
  end if;
  if jsonb_array_length(source_refs) > 20 then
    raise exception 'Source references must be an array of at most 20 items';
  end if;
  if exists (
    select 1 from jsonb_array_elements(source_refs) as source_items(reference)
    where jsonb_typeof(reference) is distinct from 'string'
      or nullif(trim(reference #>> '{}'), '') is null
  ) then
    raise exception 'Each source reference must be non-empty text';
  end if;

  update public.learning_lessons
  set slug = content_slug,
      age_group = lesson_age_group,
      primary_language = requested_primary_language,
      source_references = source_refs,
      publishing_status = 'draft',
      reviewer_id = null,
      reviewed_at = null,
      review_notes = null,
      updated_at = now()
  where id = lesson_id;

  insert into public.lesson_translations (lesson_id, language, title, body)
  values
    (lesson_id, 'ar', trim(title_ar), trim(body_ar)),
    (lesson_id, 'en', trim(title_en), trim(body_en))
  on conflict (lesson_id, language) do update
  set title = excluded.title,
      body = excluded.body,
      updated_at = now();

  if prior = 'review' then
    insert into public.content_review_events (
      entity_type, entity_id, from_status, to_status, actor_id, notes
    ) values (
      'lesson', lesson_id, 'review', 'draft', auth.uid(), 'Content edited; review must be repeated.'
    );
  end if;
end;
$$;

create or replace function public.has_valid_content_sources(source_refs jsonb)
returns boolean
language sql
immutable
set search_path = public, pg_temp
as $$
  select case
    when jsonb_typeof(source_refs) = 'array' then
      case
        when jsonb_array_length(source_refs) > 0 then not exists (
          select 1
          from jsonb_array_elements(source_refs) as source_items(reference)
          where jsonb_typeof(reference) is distinct from 'string'
            or nullif(trim(reference #>> '{}'), '') is null
        )
        else false
      end
    else false
  end;
$$;

revoke all on function public.has_valid_content_sources(jsonb) from public;

create or replace function public.publish_story(
  story_id uuid,
  reviewer_notes text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  prior publishing_status;
begin
  if not public.is_noor_editor() then
    raise exception 'Editor permission required';
  end if;

  select publishing_status into prior
  from public.learning_stories
  where id = story_id
  for update;
  if prior is null then raise exception 'Story not found'; end if;
  if prior <> 'review' then
    raise exception 'Only reviewed content can be published';
  end if;
  if not public.has_valid_content_sources(
    (select source_references from public.learning_stories where id = story_id)
  ) then
    raise exception 'At least one non-empty source reference is required';
  end if;
  if not exists (
    select 1 from public.story_translations translation
    where translation.story_id = $1
      and translation.language = 'ar'
      and nullif(trim(translation.title), '') is not null
      and nullif(trim(translation.body), '') is not null
  ) or not exists (
    select 1 from public.story_translations translation
    where translation.story_id = $1
      and translation.language = 'en'
      and nullif(trim(translation.title), '') is not null
      and nullif(trim(translation.body), '') is not null
  ) then
    raise exception 'Arabic and English story translations are required';
  end if;
  if exists (
    select 1 from public.learning_stories
    where id = story_id and contributor_id = auth.uid()
  ) then
    raise exception 'A different editor must review this story';
  end if;

  update public.learning_stories
  set publishing_status = 'published',
      reviewer_id = auth.uid(),
      reviewed_at = now(),
      review_notes = nullif(trim(coalesce(reviewer_notes, '')), ''),
      published_at = coalesce(published_at, now()),
      updated_at = now()
  where id = story_id;

  insert into public.content_review_events (
    entity_type, entity_id, from_status, to_status, actor_id, notes
  ) values (
    'story', story_id, prior, 'published', auth.uid(),
    nullif(trim(coalesce(reviewer_notes, '')), '')
  );
end;
$$;

create or replace function public.publish_lesson(
  lesson_id uuid,
  reviewer_notes text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  prior publishing_status;
begin
  if not public.is_noor_editor() then
    raise exception 'Editor permission required';
  end if;
  select publishing_status into prior
  from public.learning_lessons
  where id = lesson_id
  for update;
  if prior is null then raise exception 'Lesson not found'; end if;
  if prior <> 'review' then
    raise exception 'Only reviewed content can be published';
  end if;
  if not public.has_valid_content_sources(
    (select source_references from public.learning_lessons where id = lesson_id)
  ) then
    raise exception 'At least one non-empty source reference is required';
  end if;
  if not exists (
    select 1 from public.lesson_translations translation
    where translation.lesson_id = $1
      and translation.language = 'ar'
      and nullif(trim(translation.title), '') is not null
      and nullif(trim(translation.body), '') is not null
  ) or not exists (
    select 1 from public.lesson_translations translation
    where translation.lesson_id = $1
      and translation.language = 'en'
      and nullif(trim(translation.title), '') is not null
      and nullif(trim(translation.body), '') is not null
  ) then
    raise exception 'Arabic and English lesson translations are required';
  end if;
  if exists (
    select 1 from public.learning_lessons
    where id = lesson_id and contributor_id = auth.uid()
  ) then
    raise exception 'A different editor must review this lesson';
  end if;

  update public.learning_lessons
  set publishing_status = 'published',
      reviewer_id = auth.uid(),
      reviewed_at = now(),
      review_notes = nullif(trim(coalesce(reviewer_notes, '')), ''),
      published_at = coalesce(published_at, now()),
      updated_at = now()
  where id = lesson_id;

  insert into public.content_review_events (
    entity_type, entity_id, from_status, to_status, actor_id, notes
  ) values (
    'lesson', lesson_id, prior, 'published', auth.uid(),
    nullif(trim(coalesce(reviewer_notes, '')), '')
  );
end;
$$;

revoke all on function public.submit_story_for_review(uuid, text) from public;
revoke all on function public.create_story_draft(text, text, text, text, text, text, text, jsonb) from public;
revoke all on function public.update_story_draft(uuid, text, text, text, text, text, text, text, jsonb) from public;
revoke all on function public.submit_lesson_for_review(uuid, text) from public;
revoke all on function public.create_lesson_draft(text, text, text, text, text, text, text, jsonb) from public;
revoke all on function public.update_lesson_draft(uuid, text, text, text, text, text, text, text, jsonb) from public;
revoke all on function public.publish_story(uuid, text) from public;
revoke all on function public.publish_lesson(uuid, text) from public;
grant execute on function public.submit_story_for_review(uuid, text) to authenticated;
grant execute on function public.create_story_draft(text, text, text, text, text, text, text, jsonb) to authenticated;
grant execute on function public.update_story_draft(uuid, text, text, text, text, text, text, text, jsonb) to authenticated;
grant execute on function public.submit_lesson_for_review(uuid, text) to authenticated;
grant execute on function public.create_lesson_draft(text, text, text, text, text, text, text, jsonb) to authenticated;
grant execute on function public.update_lesson_draft(uuid, text, text, text, text, text, text, text, jsonb) to authenticated;
grant execute on function public.publish_story(uuid, text) to authenticated;
grant execute on function public.publish_lesson(uuid, text) to authenticated;

create or replace function public.guard_story_publication()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    if new.contributor_id is distinct from auth.uid()
      or new.created_by is distinct from auth.uid() then
      raise exception 'Content contributor identity must match the creating user';
    end if;
  elsif pg_trigger_depth() <= 1
    and (new.contributor_id is distinct from old.contributor_id
      or new.created_by is distinct from old.created_by) then
    raise exception 'Content contributor identity cannot be changed';
  end if;

  if new.publishing_status = 'published' then
    if tg_op = 'INSERT' then
      raise exception 'Story must pass review before publication';
    end if;
    if old.publishing_status = 'published' then
      if (to_jsonb(new) - 'updated_at') is distinct from (to_jsonb(old) - 'updated_at') then
        raise exception 'Published stories must return to review before editing';
      end if;
      return new;
    end if;
    if old.publishing_status <> 'review' then
      raise exception 'Story must pass review before publication';
    end if;
    if not public.is_noor_editor() then
      raise exception 'Editor permission required';
    end if;
    if new.reviewer_id is distinct from auth.uid() or new.reviewed_at is null then
      raise exception 'Reviewer metadata is required';
    end if;
    if new.contributor_id is not null and new.reviewer_id = new.contributor_id then
      raise exception 'An independent editor must review this story';
    end if;
    if not public.has_valid_content_sources(new.source_references) then
      raise exception 'A valid text source reference is required';
    end if;
    if not exists (
      select 1 from public.story_translations translation
      where translation.story_id = new.id
        and translation.language = 'ar'
        and nullif(trim(translation.title), '') is not null
        and nullif(trim(translation.body), '') is not null
    ) or not exists (
      select 1 from public.story_translations translation
      where translation.story_id = new.id
        and translation.language = 'en'
        and nullif(trim(translation.title), '') is not null
        and nullif(trim(translation.body), '') is not null
    ) then
      raise exception 'Arabic and English story translations are required';
    end if;
  end if;
  return new;
end;
$$;

create or replace function public.guard_lesson_publication()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    if new.contributor_id is distinct from auth.uid()
      or new.created_by is distinct from auth.uid() then
      raise exception 'Content contributor identity must match the creating user';
    end if;
  elsif pg_trigger_depth() <= 1
    and (new.contributor_id is distinct from old.contributor_id
      or new.created_by is distinct from old.created_by) then
    raise exception 'Content contributor identity cannot be changed';
  end if;

  if new.publishing_status = 'published' then
    if tg_op = 'INSERT' then
      raise exception 'Lesson must pass review before publication';
    end if;
    if old.publishing_status = 'published' then
      if (to_jsonb(new) - 'updated_at') is distinct from (to_jsonb(old) - 'updated_at') then
        raise exception 'Published lessons must return to review before editing';
      end if;
      return new;
    end if;
    if old.publishing_status <> 'review' then
      raise exception 'Lesson must pass review before publication';
    end if;
    if not public.is_noor_editor() then
      raise exception 'Editor permission required';
    end if;
    if new.reviewer_id is distinct from auth.uid() or new.reviewed_at is null then
      raise exception 'Reviewer metadata is required';
    end if;
    if new.contributor_id is not null and new.reviewer_id = new.contributor_id then
      raise exception 'An independent editor must review this lesson';
    end if;
    if not public.has_valid_content_sources(new.source_references) then
      raise exception 'A valid text source reference is required';
    end if;
    if not exists (
      select 1 from public.lesson_translations translation
      where translation.lesson_id = new.id
        and translation.language = 'ar'
        and nullif(trim(translation.title), '') is not null
        and nullif(trim(translation.body), '') is not null
    ) or not exists (
      select 1 from public.lesson_translations translation
      where translation.lesson_id = new.id
        and translation.language = 'en'
        and nullif(trim(translation.title), '') is not null
        and nullif(trim(translation.body), '') is not null
    ) then
      raise exception 'Arabic and English lesson translations are required';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_story_publication on public.learning_stories;
create trigger guard_story_publication
  before insert or update on public.learning_stories
  for each row execute function public.guard_story_publication();

drop trigger if exists guard_lesson_publication on public.learning_lessons;
create trigger guard_lesson_publication
  before insert or update on public.learning_lessons
  for each row execute function public.guard_lesson_publication();

create or replace function public.is_public_content_entity(
  requested_entity_type text,
  requested_entity_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select case requested_entity_type
    when 'story' then exists (
      select 1 from public.learning_stories story
      where story.id = requested_entity_id
        and story.publishing_status = 'published'
        and not story.is_sample
    )
    when 'lesson' then exists (
      select 1 from public.learning_lessons lesson
      where lesson.id = requested_entity_id
        and lesson.publishing_status = 'published'
        and not lesson.is_sample
    )
    when 'activity' then exists (
      select 1
      from public.learning_activities activity
      join public.learning_lessons lesson on lesson.id = activity.lesson_id
      where activity.id = requested_entity_id
        and activity.publishing_status = 'published'
        and lesson.publishing_status = 'published'
        and not lesson.is_sample
    )
    when 'category' then exists (
      select 1 from public.content_categories category
      where category.id = requested_entity_id and category.active
    )
    else false
  end;
$$;

revoke all on function public.is_public_content_entity(text, uuid) from public;

create or replace function public.guard_published_content_translations()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_table_name = 'story_translations' then
    if tg_op <> 'INSERT' and public.is_public_content_entity('story', old.story_id) then
      raise exception 'Unpublish a story before changing its translations';
    end if;
    if tg_op <> 'DELETE' and public.is_public_content_entity('story', new.story_id) then
      raise exception 'Unpublish a story before changing its translations';
    end if;
  else
    if tg_op <> 'INSERT' and public.is_public_content_entity('lesson', old.lesson_id) then
      raise exception 'Unpublish a lesson before changing its translations';
    end if;
    if tg_op <> 'DELETE' and public.is_public_content_entity('lesson', new.lesson_id) then
      raise exception 'Unpublish a lesson before changing its translations';
    end if;
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_published_story_translations on public.story_translations;
create trigger guard_published_story_translations
  before insert or update or delete on public.story_translations
  for each row execute function public.guard_published_content_translations();

drop trigger if exists guard_published_lesson_translations on public.lesson_translations;
create trigger guard_published_lesson_translations
  before insert or update or delete on public.lesson_translations
  for each row execute function public.guard_published_content_translations();

create or replace function public.guard_published_content_assets()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if pg_trigger_depth() <= 1 then
    if tg_op <> 'INSERT'
      and public.is_public_content_entity(old.entity_type, old.entity_id) then
      raise exception 'Unpublish content before changing its assets';
    end if;
    if tg_op <> 'DELETE'
      and public.is_public_content_entity(new.entity_type, new.entity_id) then
      raise exception 'Unpublish content before changing its assets';
    end if;
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_published_content_assets on public.content_assets;
create trigger guard_published_content_assets
  before insert or update or delete on public.content_assets
  for each row execute function public.guard_published_content_assets();

create or replace function public.guard_published_activities()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op <> 'INSERT' and public.is_public_content_entity('activity', old.id) then
    raise exception 'Unpublish the parent lesson before changing activities';
  end if;
  if tg_op <> 'DELETE' and public.is_public_content_entity('activity', new.id) then
    raise exception 'Unpublish the parent lesson before changing activities';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_published_activities on public.learning_activities;
create trigger guard_published_activities
  before insert or update or delete on public.learning_activities
  for each row execute function public.guard_published_activities();

-- A private bucket prevents drafts from being fetched by anonymous users.
-- Public reads are allowed only after an asset is linked to published content.
update storage.buckets
set public = false
where id = 'noor-public-content';

create or replace function public.is_public_content_asset(
  requested_bucket text,
  requested_path text
)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.content_assets asset
    where asset.bucket_id = requested_bucket
      and asset.object_path = requested_path
      and public.is_public_content_entity(asset.entity_type, asset.entity_id)
  );
$$;

revoke all on function public.is_public_content_asset(text, text) from public;
grant execute on function public.is_public_content_asset(text, text) to anon, authenticated;

drop policy if exists "noor public content read" on storage.objects;
create policy "noor public content read"
  on storage.objects for select
  to anon, authenticated
  using (
    bucket_id = 'noor-public-content'
    and public.is_public_content_asset(bucket_id, name)
  );

