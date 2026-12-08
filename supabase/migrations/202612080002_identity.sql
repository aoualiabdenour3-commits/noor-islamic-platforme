create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  preferred_language text not null default 'ar'
    constraint profiles_preferred_language_check
    check (preferred_language in ('ar', 'en')),
  account_settings jsonb not null default '{}'::jsonb
    constraint profiles_account_settings_object_check
    check (jsonb_typeof(account_settings) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  dark_mode boolean not null default false,
  font_size smallint not null default 30
    constraint user_preferences_font_size_check check (font_size between 20 and 44),
  show_translation boolean not null default true,
  translation_language text not null default 'en'
    constraint user_preferences_translation_language_check
    check (translation_language in ('en', 'fr')),
  line_height numeric(3,1) not null default 2.2
    constraint user_preferences_line_height_check check (line_height between 1.5 and 3.0),
  reader_theme text not null default 'light'
    constraint user_preferences_reader_theme_check
    check (reader_theme in ('light', 'sepia', 'dark')),
  daily_wird_goal integer not null default 10
    constraint user_preferences_wird_goal_check check (daily_wird_goal between 1 and 999),
  daily_wird_unit text not null default 'verses'
    constraint user_preferences_wird_unit_check
    check (daily_wird_unit in ('verses', 'pages')),
  updated_at timestamptz not null default now()
);

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), '')
  )
  on conflict (id) do nothing;

  insert into public.user_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();
