alter table public.prayer_preferences
  add column if not exists adhan_enabled boolean not null default false,
  add column if not exists adhan_automatic_playback boolean not null default false,
  add column if not exists adhan_mode text not null default 'notification'
    constraint prayer_adhan_mode_check check (adhan_mode in ('full', 'short', 'notification')),
  add column if not exists adhan_minutes_before smallint not null default 10
    constraint prayer_adhan_minutes_check check (adhan_minutes_before in (0, 5, 10, 15)),
  add column if not exists adhan_vibration boolean not null default false,
  add column if not exists adhan_prayers jsonb not null default
    '{"Fajr":true,"Dhuhr":true,"Asr":true,"Maghrib":true,"Isha":true}'::jsonb,
  add column if not exists adhan_muadhin_id text not null default 'doha-public-domain';
