create table public.noor_usage_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  started_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  ended_at timestamptz
);
alter table public.noor_usage_sessions enable row level security;
revoke all on public.noor_usage_sessions from anon, authenticated;

create or replace function public.start_noor_usage_session() returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare sid uuid;
begin
  if auth.uid() is null then return null; end if;
  insert into public.noor_usage_sessions(user_id) values(auth.uid()) returning id into sid;
  return sid;
end; $$;
create or replace function public.touch_noor_usage_session(p_id uuid) returns void language sql security definer set search_path=public,pg_temp as $$
  update public.noor_usage_sessions set last_seen_at=now() where id=p_id and user_id=auth.uid() and ended_at is null;
$$;
create or replace function public.end_noor_usage_session(p_id uuid) returns void language sql security definer set search_path=public,pg_temp as $$
  update public.noor_usage_sessions set ended_at=greatest(last_seen_at,now()) where id=p_id and user_id=auth.uid() and ended_at is null;
$$;
create or replace function public.admin_usage_summary() returns jsonb language sql stable security definer set search_path=public,pg_temp as $$
  select jsonb_build_object('users',count(distinct user_id),'sessions',count(*),'minutes',coalesce(round(sum(extract(epoch from (coalesce(ended_at,last_seen_at)-started_at)))/60),0))
  from public.noor_usage_sessions where public.is_noor_admin();
$$;
revoke all on function public.start_noor_usage_session() from public;
revoke all on function public.touch_noor_usage_session(uuid) from public;
revoke all on function public.end_noor_usage_session(uuid) from public;
revoke all on function public.admin_usage_summary() from public;
grant execute on function public.start_noor_usage_session() to authenticated;
grant execute on function public.touch_noor_usage_session(uuid) to authenticated;
grant execute on function public.end_noor_usage_session(uuid) to authenticated;
grant execute on function public.admin_usage_summary() to authenticated;
