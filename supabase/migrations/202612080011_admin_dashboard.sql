-- Stage 08 admin dashboard: privileged user queries, metadata-only Quran access,
-- and append-only administrative audit events.

create or replace function public.is_noor_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.app_admin_roles
    where user_id = auth.uid()
      and role = 'super_admin'
  );
$$;

revoke all on function public.is_noor_super_admin() from public;

-- Quran text is read-only to browser clients, including content editors.
drop policy if exists quran_ayahs_editor_write on public.quran_ayahs;
revoke insert, update, delete, truncate, references, trigger
  on table public.quran_ayahs from public, anon, authenticated;

-- A user's role table can be read only for self; role assignment remains an
-- operator-only database action, never a frontend operation.
revoke all on table public.app_admin_roles from public, anon;
revoke insert, update, delete, truncate, references, trigger
  on table public.app_admin_roles from public, anon, authenticated;
grant select on table public.app_admin_roles to authenticated;

-- Administrative logs are append-only for application clients.
revoke all on table public.admin_activity_logs from public, anon;
revoke insert, update, delete, truncate, references, trigger
  on table public.admin_activity_logs from public, anon, authenticated;
grant select on table public.admin_activity_logs to authenticated;
revoke all on sequence public.admin_activity_logs_id_seq from public, anon, authenticated;

create or replace function public.admin_dashboard_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, auth, pg_temp
as $$
begin
  if not public.is_noor_admin() then
    raise exception using errcode = '42501', message = 'Administrator permission required';
  end if;

  return jsonb_build_object(
    'total_users', (
      select count(*) from auth.users where coalesce(is_anonymous, false) = false
    ),
    'published_stories', (
      select count(*) from public.learning_stories where publishing_status = 'published'
    ),
    'draft_stories', (
      select count(*) from public.learning_stories where publishing_status = 'draft'
    ),
    'lessons', (select count(*) from public.learning_lessons),
    'categories', (select count(*) from public.content_categories)
  );
end;
$$;

create or replace function public.admin_list_users(
  p_search text default null,
  p_status text default 'all',
  p_page integer default 1,
  p_page_size integer default 25
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, auth, pg_temp
as $$
declare
  normalized_search text := nullif(lower(trim(coalesce(p_search, ''))), '');
  normalized_status text := coalesce(p_status, 'all');
  result_total bigint;
  result_users jsonb;
begin
  if not public.is_noor_super_admin() then
    raise exception using errcode = '42501', message = 'Super administrator permission required';
  end if;
  if char_length(coalesce(p_search, '')) > 100 then
    raise exception using errcode = '22023', message = 'Search query is too long';
  end if;
  if normalized_status not in ('all', 'active', 'suspended', 'unconfirmed') then
    raise exception using errcode = '22023', message = 'Invalid account status filter';
  end if;
  if p_page is null or p_page < 1 or p_page > 1000000
    or p_page_size is null or p_page_size not between 1 and 100 then
    raise exception using errcode = '22023', message = 'Invalid pagination parameters';
  end if;

  with candidates as materialized (
    select
      u.id as user_id,
      u.email,
      p.display_name,
      u.created_at,
      u.last_sign_in_at,
      u.email_confirmed_at,
      u.banned_until
    from auth.users u
    left join public.profiles p on p.id = u.id
    where coalesce(u.is_anonymous, false) = false
      and (
        normalized_search is null
        or position(normalized_search in lower(coalesce(u.email, ''))) > 0
        or position(normalized_search in lower(coalesce(p.display_name, ''))) > 0
      )
      and (
        normalized_status = 'all'
        or (normalized_status = 'active'
          and u.email_confirmed_at is not null
          and (u.banned_until is null or u.banned_until <= now()))
        or (normalized_status = 'suspended' and u.banned_until > now())
        or (normalized_status = 'unconfirmed' and u.email_confirmed_at is null)
      )
  ),
  page_rows as (
    select *
    from candidates
    order by created_at desc, user_id
    limit p_page_size
    offset ((p_page - 1) * p_page_size)
  )
  select
    (select count(*) from candidates),
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'user_id', user_id,
            'email', email,
            'display_name', display_name,
            'created_at', created_at,
            'last_sign_in_at', last_sign_in_at,
            'email_confirmed_at', email_confirmed_at,
            'banned_until', banned_until
          )
          order by created_at desc, user_id
        )
        from page_rows
      ),
      '[]'::jsonb
    )
  into result_total, result_users;

  return jsonb_build_object(
    'total', result_total,
    'page', p_page,
    'page_size', p_page_size,
    'users', result_users
  );
end;
$$;

revoke all on function public.admin_dashboard_stats() from public;
revoke all on function public.admin_list_users(text, text, integer, integer) from public;
grant execute on function public.admin_dashboard_stats() to authenticated;
grant execute on function public.admin_list_users(text, text, integer, integer) to authenticated;

create or replace function public.log_admin_table_change()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  row_data jsonb;
  row_id text;
  operation_name text := lower(tg_op);
begin
  if auth.uid() is null then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;

  if tg_op = 'DELETE' then
    row_data := to_jsonb(old);
  else
    row_data := to_jsonb(new);
  end if;

  row_id := coalesce(
    row_data ->> 'id',
    row_data ->> 'user_id',
    row_data ->> 'story_id',
    row_data ->> 'lesson_id',
    row_data ->> 'slug'
  );

  insert into public.admin_activity_logs (
    actor_id, action, entity_type, entity_id, metadata
  ) values (
    auth.uid(),
    tg_table_name || '.' || operation_name,
    tg_table_name,
    row_id,
    jsonb_build_object('operation', operation_name)
  );

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

revoke all on function public.log_admin_table_change() from public;

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'app_admin_roles',
    'content_categories',
    'learning_stories',
    'story_translations',
    'learning_lessons',
    'lesson_translations',
    'learning_activities',
    'content_assets',
    'quran_surahs',
    'quran_reciters',
    'quran_audio_references'
  ]
  loop
    execute format(
      'drop trigger if exists %I on public.%I',
      'audit_admin_' || table_name,
      table_name
    );
    execute format(
      'create trigger %I after insert or update or delete on public.%I for each row execute function public.log_admin_table_change()',
      'audit_admin_' || table_name,
      table_name
    );
  end loop;
end;
$$;
