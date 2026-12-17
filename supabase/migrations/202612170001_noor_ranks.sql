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
create policy noor_rank_profile_update on public.noor_gamification_profiles for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy noor_xp_own on public.noor_xp_transactions for select to authenticated using (user_id = auth.uid());
revoke all on public.noor_xp_transactions from anon, authenticated;
grant select on public.noor_xp_transactions to authenticated;
