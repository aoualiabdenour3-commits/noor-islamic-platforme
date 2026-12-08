create table public.user_activity_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  activity_type text not null
    constraint user_activity_events_type_check
    check (activity_type in (
      'quran_reading',
      'quran_goal',
      'prayer_completed',
      'lesson_completed',
      'quiz_completed',
      'adhkar_session'
    )),
  activity_key text not null
    constraint user_activity_events_key_check check (length(activity_key) between 1 and 180),
  activity_date date not null,
  activity_count smallint not null default 1
    constraint user_activity_events_count_check check (activity_count > 0),
  activity_score smallint not null
    constraint user_activity_events_score_check check (activity_score > 0),
  metadata jsonb not null default '{}'::jsonb
    constraint user_activity_events_metadata_check check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now(),
  constraint user_activity_events_dedupe unique (user_id, activity_type, activity_key)
);

create index user_activity_events_user_date_idx
  on public.user_activity_events (user_id, activity_date desc);

alter table public.user_activity_events enable row level security;
revoke all on public.user_activity_events from anon, authenticated;
grant select on public.user_activity_events to authenticated;

create policy user_activity_events_select_own
  on public.user_activity_events for select
  to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.noor_activity_weight(p_activity_type text)
returns smallint
language sql
immutable
set search_path = ''
as $$
  select case p_activity_type
    when 'quran_reading' then 2
    when 'quran_goal' then 2
    when 'prayer_completed' then 1
    when 'lesson_completed' then 2
    when 'quiz_completed' then 2
    when 'adhkar_session' then 1
    else null
  end::smallint;
$$;

revoke all on function public.noor_activity_weight(text) from public, anon, authenticated;

create or replace function public.record_my_activity(
  p_activity_type text,
  p_activity_key text,
  p_activity_date date,
  p_metadata jsonb default '{}'::jsonb
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  normalized_key text;
  weight smallint;
  inserted_count integer;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = '28000';
  end if;

  weight := public.noor_activity_weight(p_activity_type);
  if weight is null then
    raise exception 'Unsupported activity type.' using errcode = '22023';
  end if;
  if p_activity_key is null or length(p_activity_key) not between 1 and 120 then
    raise exception 'Invalid activity key.' using errcode = '22023';
  end if;
  if p_metadata is null or jsonb_typeof(p_metadata) <> 'object'
     or pg_column_size(p_metadata) > 2048 then
    raise exception 'Invalid activity metadata.' using errcode = '22023';
  end if;
  if p_activity_date is null
     or p_activity_date not between current_date - 1 and current_date + 1 then
    raise exception 'Activity date is outside the allowed range.' using errcode = '22023';
  end if;

  normalized_key := case
    when p_activity_type in ('quran_reading', 'quran_goal', 'prayer_completed')
      then to_char(p_activity_date, 'YYYY-MM-DD') || ':' || p_activity_key
    else p_activity_key
  end;

  insert into public.user_activity_events (
    user_id,
    activity_type,
    activity_key,
    activity_date,
    activity_count,
    activity_score,
    metadata
  )
  values (
    current_user_id,
    p_activity_type,
    normalized_key,
    p_activity_date,
    1,
    weight,
    p_metadata
  )
  on conflict (user_id, activity_type, activity_key) do nothing;

  get diagnostics inserted_count = row_count;
  return inserted_count = 1;
end;
$$;

revoke all on function public.record_my_activity(text, text, date, jsonb) from public, anon;
grant execute on function public.record_my_activity(text, text, date, jsonb) to authenticated;

create or replace function public.get_my_activity_stats(p_local_today date)
returns table (
  total_active_days bigint,
  total_activities bigint,
  current_streak integer,
  longest_streak integer
)
language sql
stable
security invoker
set search_path = ''
as $$
  with activity_days as (
    select e.activity_date, sum(e.activity_count)::bigint as activity_count
    from public.user_activity_events e
    where e.user_id = (select auth.uid())
    group by e.activity_date
  ),
  anchor_day as (
    select case
      when exists (select 1 from activity_days where activity_date = p_local_today)
        then p_local_today
      else p_local_today - 1
    end as value
  ),
  current_run as (
    select count(*)::integer as value
    from (
      select
        d.activity_date,
        row_number() over (order by d.activity_date desc) as position
      from activity_days d, anchor_day a
      where d.activity_date <= a.value
    ) streak
    cross join anchor_day a
    where streak.activity_date = a.value - (streak.position - 1)::integer
  ),
  streak_groups as (
    select
      d.activity_date,
      d.activity_date - row_number() over (order by d.activity_date)::integer as group_id
    from activity_days d
  ),
  longest_run as (
    select coalesce(max(run_length), 0)::integer as value
    from (
      select count(*)::integer as run_length
      from streak_groups
      group by group_id
    ) runs
  )
  select
    (select count(*) from activity_days),
    coalesce((select sum(activity_count) from activity_days), 0),
    coalesce((select value from current_run), 0),
    (select value from longest_run);
$$;

revoke all on function public.get_my_activity_stats(date) from public, anon;
grant execute on function public.get_my_activity_stats(date) to authenticated;
