-- Editorial archive and unpublish actions must update status and review history
-- together, rather than relying on frontend-only checks.

-- Content changes go through the checked editorial RPCs. In particular, a
-- browser client cannot bypass review history by directly changing status.
revoke insert, update, delete, truncate, references, trigger
  on table public.learning_stories, public.story_translations,
            public.learning_lessons, public.lesson_translations
  from public, anon, authenticated;
grant select on table public.learning_stories, public.story_translations,
                         public.learning_lessons, public.lesson_translations
  to anon, authenticated;
alter table public.learning_activities
  add column if not exists contributor_id uuid references auth.users(id) on delete set null,
  add column if not exists reviewer_id uuid references auth.users(id) on delete set null,
  add column if not exists reviewed_at timestamptz,
  add column if not exists review_notes text;
revoke insert, update, delete, truncate, references, trigger
  on table public.learning_activities from public, anon, authenticated;
grant select on table public.learning_activities to anon, authenticated;

create or replace function public.admin_save_activity(
  p_activity_id uuid,
  p_lesson_id uuid,
  p_activity_type text,
  p_sort_order integer,
  p_configuration jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  prior_status public.publishing_status;
  saved_id uuid;
begin
  if not public.is_noor_editor() then
    raise exception using errcode = '42501', message = 'Editor permission required';
  end if;
  if p_activity_type is null or p_activity_type not in ('quiz', 'reflection', 'task', 'vocabulary')
    or p_sort_order is null or p_sort_order not between 0 and 10000
    or p_configuration is null
    or jsonb_typeof(p_configuration) is distinct from 'object'
    or jsonb_typeof(p_configuration -> 'ar') is distinct from 'object'
    or jsonb_typeof(p_configuration -> 'en') is distinct from 'object'
    or octet_length(p_configuration::text) > 65536 then
    raise exception using errcode = '22023', message = 'Invalid activity type, order, or bilingual configuration';
  end if;
  if not exists (
    select 1 from public.learning_lessons
    where id = p_lesson_id and publishing_status <> 'archived'
  ) then
    raise exception using errcode = '22023', message = 'An active lesson is required';
  end if;

  if p_activity_id is null then
    insert into public.learning_activities (
      lesson_id, activity_type, sort_order, configuration, publishing_status, contributor_id
    ) values (
      p_lesson_id, p_activity_type, p_sort_order, p_configuration, 'draft', auth.uid()
    )
    returning id into saved_id;
    return saved_id;
  end if;

  select publishing_status
  into prior_status
  from public.learning_activities
  where id = p_activity_id
  for update;
  if prior_status is null or prior_status not in ('draft', 'review') then
    raise exception using errcode = 'P0002', message = 'Only draft or review activities can be edited';
  end if;

  update public.learning_activities
  set lesson_id = p_lesson_id,
      activity_type = p_activity_type,
      sort_order = p_sort_order,
      configuration = p_configuration,
      publishing_status = 'draft',
      reviewer_id = null,
      reviewed_at = null,
      review_notes = null,
      updated_at = now()
  where id = p_activity_id;

  if prior_status = 'review' then
    insert into public.content_review_events (
      entity_type, entity_id, from_status, to_status, actor_id, notes
    ) values (
      'activity', p_activity_id, 'review', 'draft', auth.uid(),
      'Activity edited; review must be repeated.'
    );
  end if;

  return p_activity_id;
end;
$$;

create or replace function public.admin_set_activity_status(
  p_activity_id uuid,
  p_target_status text,
  p_notes text default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  prior_status public.publishing_status;
  activity_contributor uuid;
  parent_status public.publishing_status;
  next_status public.publishing_status;
  parent_lesson_id uuid;
begin
  if not public.is_noor_editor() then
    raise exception using errcode = '42501', message = 'Editor permission required';
  end if;
  if p_target_status is null or p_target_status not in ('draft', 'review', 'published', 'archived')
    or char_length(coalesce(p_notes, '')) > 500 then
    raise exception using errcode = '22023', message = 'Invalid activity status or notes';
  end if;
  next_status := p_target_status::public.publishing_status;

  select publishing_status, contributor_id, lesson_id
  into prior_status, activity_contributor, parent_lesson_id
  from public.learning_activities
  where id = p_activity_id
  for update;
  if prior_status is null then
    raise exception using errcode = 'P0002', message = 'Activity not found';
  end if;
  if prior_status = next_status then
    raise exception using errcode = '22023', message = 'Activity already has this status';
  end if;

  if next_status = 'review' and prior_status <> 'draft' then
    raise exception using errcode = '22023', message = 'Only drafts can be submitted for review';
  end if;
  if next_status = 'published' then
    if prior_status <> 'review' then
      raise exception using errcode = '22023', message = 'Activity must be reviewed before publication';
    end if;
    if activity_contributor is not null and activity_contributor = auth.uid() then
      raise exception using errcode = '42501', message = 'An independent editor must review this activity';
    end if;
    select publishing_status into parent_status
    from public.learning_lessons
    where id = parent_lesson_id;
    if parent_status <> 'published' then
      raise exception using errcode = '22023', message = 'The parent lesson must be published first';
    end if;
    if exists (
      select 1
      from public.learning_activities
      where id = p_activity_id
        and (
          coalesce(configuration -> 'ar', '{}'::jsonb) = '{}'::jsonb
          or coalesce(configuration -> 'en', '{}'::jsonb) = '{}'::jsonb
        )
    ) then
      raise exception using errcode = '22023', message = 'Arabic and English activity content are required';
    end if;
  end if;
  if next_status = 'draft' and prior_status not in ('review', 'published', 'archived') then
    raise exception using errcode = '22023', message = 'Activity cannot be returned to draft from this status';
  end if;
  if next_status = 'archived' and prior_status = 'archived' then
    raise exception using errcode = '22023', message = 'Activity is already archived';
  end if;

  update public.learning_activities
  set publishing_status = next_status,
      reviewer_id = case when next_status = 'published' then auth.uid()
        when next_status = 'draft' then null else reviewer_id end,
      reviewed_at = case when next_status = 'published' then now()
        when next_status = 'draft' then null else reviewed_at end,
      review_notes = case when next_status = 'draft' then null
        else nullif(trim(coalesce(p_notes, '')), '') end,
      updated_at = now()
  where id = p_activity_id;

  insert into public.content_review_events (
    entity_type, entity_id, from_status, to_status, actor_id, notes
  ) values (
    'activity', p_activity_id, prior_status, next_status, auth.uid(),
    nullif(trim(coalesce(p_notes, '')), '')
  );
end;
$$;

create or replace function public.admin_set_content_category(
  p_entity_type text,
  p_entity_id uuid,
  p_category_id uuid
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  affected_rows integer;
begin
  if not public.is_noor_editor() then
    raise exception using errcode = '42501', message = 'Editor permission required';
  end if;
  if p_entity_type is null or p_entity_type not in ('story', 'lesson') then
    raise exception using errcode = '22023', message = 'Invalid content type';
  end if;
  if p_category_id is not null and not exists (
    select 1 from public.content_categories
    where id = p_category_id and active
  ) then
    if not exists (
      select 1 from public.learning_stories
      where id = p_entity_id and category_id = p_category_id
      union all
      select 1 from public.learning_lessons
      where id = p_entity_id and category_id = p_category_id
    ) then
      raise exception using errcode = '22023', message = 'Category is not active';
    end if;
  end if;

  if p_entity_type = 'story' then
    update public.learning_stories
    set category_id = p_category_id,
        updated_at = now()
    where id = p_entity_id
      and publishing_status in ('draft', 'review');
  else
    update public.learning_lessons
    set category_id = p_category_id,
        updated_at = now()
    where id = p_entity_id
      and publishing_status in ('draft', 'review');
  end if;
  get diagnostics affected_rows = row_count;
  if affected_rows = 0 then
    raise exception using errcode = 'P0002', message = 'Editable draft or review content not found';
  end if;
end;
$$;

create or replace function public.admin_set_content_status(
  entity_type text,
  entity_id uuid,
  target_status text,
  notes text default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  prior_status public.publishing_status;
  next_status public.publishing_status;
begin
  if not public.is_noor_editor() then
    raise exception using errcode = '42501', message = 'Editor permission required';
  end if;
  if entity_type is null or entity_type not in ('story', 'lesson') then
    raise exception using errcode = '22023', message = 'Invalid content type';
  end if;
  if target_status is null or target_status not in ('draft', 'archived') then
    raise exception using errcode = '22023', message = 'Invalid target status';
  end if;
  next_status := target_status::public.publishing_status;
  if char_length(coalesce(notes, '')) > 500 then
    raise exception using errcode = '22023', message = 'Notes are too long';
  end if;

  if entity_type = 'story' then
    select publishing_status into prior_status
    from public.learning_stories
    where id = entity_id
    for update;
  else
    select publishing_status into prior_status
    from public.learning_lessons
    where id = entity_id
    for update;
  end if;

  if prior_status is null then
    raise exception using errcode = 'P0002', message = 'Content not found';
  end if;
  if prior_status = next_status then
    raise exception using errcode = '22023', message = 'Content already has this status';
  end if;

  if entity_type = 'story' then
    update public.learning_stories
    set publishing_status = next_status,
        published_at = case when next_status = 'draft' then null else published_at end,
        reviewer_id = case when next_status = 'draft' then null else reviewer_id end,
        reviewed_at = case when next_status = 'draft' then null else reviewed_at end,
        review_notes = case when next_status = 'draft' then null else review_notes end,
        updated_at = now()
    where id = entity_id;
  else
    update public.learning_lessons
    set publishing_status = next_status,
        published_at = case when next_status = 'draft' then null else published_at end,
        reviewer_id = case when next_status = 'draft' then null else reviewer_id end,
        reviewed_at = case when next_status = 'draft' then null else reviewed_at end,
        review_notes = case when next_status = 'draft' then null else review_notes end,
        updated_at = now()
    where id = entity_id;
  end if;

  insert into public.content_review_events (
    entity_type, entity_id, from_status, to_status, actor_id, notes
  ) values (
    entity_type,
    entity_id,
    prior_status,
    next_status,
    auth.uid(),
    nullif(trim(coalesce(notes, '')), '')
  );
end;
$$;

revoke all on function public.admin_set_content_status(text, uuid, text, text) from public;
revoke all on function public.admin_set_content_category(text, uuid, uuid) from public;
revoke all on function public.admin_save_activity(uuid, uuid, text, integer, jsonb) from public;
revoke all on function public.admin_set_activity_status(uuid, text, text) from public;
grant execute on function public.admin_set_content_status(text, uuid, text, text) to authenticated;
grant execute on function public.admin_set_content_category(text, uuid, uuid) to authenticated;
grant execute on function public.admin_save_activity(uuid, uuid, text, integer, jsonb) to authenticated;
grant execute on function public.admin_set_activity_status(uuid, text, text) to authenticated;
