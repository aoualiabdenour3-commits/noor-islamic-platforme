create table public.prayer_locations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  label text not null,
  latitude numeric(9,6) not null
    constraint prayer_locations_latitude_check check (latitude between -90 and 90),
  longitude numeric(9,6) not null
    constraint prayer_locations_longitude_check check (longitude between -180 and 180),
  timezone text not null,
  is_current boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index prayer_locations_one_current_idx
  on public.prayer_locations (user_id)
  where is_current;

create table public.prayer_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  calculation_method integer not null default 19,
  adjustments jsonb not null default
    '{"Fajr":0,"Dhuhr":0,"Asr":0,"Maghrib":0,"Isha":0}'::jsonb,
  reminders_enabled boolean not null default false,
  reminder_minutes_before smallint not null default 10
    constraint prayer_reminder_minutes_check
    check (reminder_minutes_before in (5, 10, 15, 30)),
  reminder_prayers jsonb not null default
    '{"Fajr":true,"Dhuhr":true,"Asr":true,"Maghrib":true,"Isha":true}'::jsonb,
  updated_at timestamptz not null default now()
);
