create table public.noor_gamification_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  lifetime_xp integer not null default 0 check (lifetime_xp >= 0),
  seasonal_xp integer not null default 0 check (seasonal_xp >= 0),
  public_nickname text check (public_nickname is null or length(public_nickname) between 2 and 30),
  leaderboard_opt_in boolean not null default false,
  updated_at timestamptz not null default now()
);
create table public.noor_xp_transactions (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  source text not null check (source in ('quiz','quiz_perfect','lesson','challenge','seerah','names','streak','tournament')),
  source_key text not null check (length(source_key) between 1 and 180), amount integer not null check (amount > 0 and amount <= 1000),
  created_at timestamptz not null default now(), unique(user_id, source, source_key)
);
alter table public.noor_gamification_profiles enable row level security;
alter table public.noor_xp_transactions enable row level security;
create policy noor_rank_profile_own on public.noor_gamification_profiles for select to authenticated using (user_id = auth.uid());
create policy noor_xp_own on public.noor_xp_transactions for select to authenticated using (user_id = auth.uid());
revoke all on public.noor_gamification_profiles from anon, authenticated;
grant select on public.noor_gamification_profiles to authenticated;
revoke all on public.noor_xp_transactions from anon, authenticated;
grant select on public.noor_xp_transactions to authenticated;

create or replace function public.award_noor_learning_xp(p_source text, p_source_key text, p_perfect boolean default false)
returns boolean language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); base_amount integer;
begin
  if uid is null then raise exception 'Authentication is required.' using errcode = '28000'; end if;
  if p_source not in ('quiz','lesson','challenge','seerah','names','streak','tournament') then raise exception 'Unsupported learning source.' using errcode = '22023'; end if;
  if p_source_key is null or length(p_source_key) not between 1 and 180 then raise exception 'Invalid source key.' using errcode = '22023'; end if;
  base_amount := case p_source when 'quiz' then 50 when 'lesson' then 30 when 'challenge' then 40 when 'seerah' then 30 when 'names' then 20 when 'streak' then 50 when 'tournament' then 0 end;
  if p_source = 'tournament' then raise exception 'Tournament rewards require a trusted server workflow.' using errcode = '42501'; end if;
  insert into public.noor_gamification_profiles(user_id) values(uid) on conflict do nothing;
  insert into public.noor_xp_transactions(user_id, source, source_key, amount)
    values(uid, case when p_source = 'quiz' and p_perfect then 'quiz_perfect' else p_source end, p_source_key, base_amount + case when p_source = 'quiz' and p_perfect then 20 else 0 end)
    on conflict do nothing;
  if not found then return false; end if;
  update public.noor_gamification_profiles set lifetime_xp = lifetime_xp + (base_amount + case when p_source = 'quiz' and p_perfect then 20 else 0 end), seasonal_xp = seasonal_xp + (base_amount + case when p_source = 'quiz' and p_perfect then 20 else 0 end), updated_at = now() where user_id = uid;
  return true;
end; $$;
revoke all on function public.award_noor_learning_xp(text,text,boolean) from public, anon;
grant execute on function public.award_noor_learning_xp(text,text,boolean) to authenticated;
