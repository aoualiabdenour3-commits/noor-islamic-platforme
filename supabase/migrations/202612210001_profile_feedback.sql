create table public.profile_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  rating smallint not null check (rating between 1 and 5),
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now()
);
alter table public.profile_feedback enable row level security;
revoke all on public.profile_feedback from anon, authenticated;

create or replace function public.submit_profile_feedback(p_rating smallint, p_note text default '')
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare result_id uuid;
begin
  if p_rating not between 1 and 5 or char_length(coalesce(p_note, '')) > 300 then
    raise exception 'Invalid feedback.' using errcode = '22023';
  end if;
  insert into public.profile_feedback(user_id, rating, note)
  values (auth.uid(), p_rating, left(coalesce(p_note, ''), 300))
  returning id into result_id;
  return result_id;
end; $$;
revoke all on function public.submit_profile_feedback(smallint, text) from public;
grant execute on function public.submit_profile_feedback(smallint, text) to anon, authenticated;

create or replace function public.admin_list_profile_feedback(p_page integer default 1, p_page_size integer default 25)
returns jsonb language plpgsql stable security definer set search_path = public, auth, pg_temp as $$
declare result jsonb;
begin
  if not public.is_noor_admin() then raise exception 'Administrator permission required' using errcode = '42501'; end if;
  if p_page < 1 or p_page_size not between 1 and 100 then raise exception 'Invalid pagination.' using errcode = '22023'; end if;
  select jsonb_build_object('total', count(*) over (), 'items', coalesce(jsonb_agg(jsonb_build_object('id', id, 'rating', rating, 'note', note, 'created_at', created_at, 'user_id', user_id) order by created_at desc), '[]'::jsonb)) into result
  from (select * from public.profile_feedback order by created_at desc limit p_page_size offset ((p_page - 1) * p_page_size)) rows;
  return coalesce(result, jsonb_build_object('total', 0, 'items', '[]'::jsonb));
end; $$;
revoke all on function public.admin_list_profile_feedback(integer, integer) from public;
grant execute on function public.admin_list_profile_feedback(integer, integer) to authenticated;
