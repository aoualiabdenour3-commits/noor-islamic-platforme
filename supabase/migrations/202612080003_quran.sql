create table public.quran_surahs (
  id smallint primary key
    constraint quran_surahs_id_check check (id between 1 and 114),
  name_arabic text not null,
  name_simple text not null,
  translated_name text,
  verses_count integer not null
    constraint quran_surahs_verses_count_check check (verses_count > 0),
  revelation_place text not null
    constraint quran_surahs_revelation_place_check
    check (revelation_place in ('makkah', 'madinah')),
  provider_metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.quran_ayahs (
  id bigint primary key,
  surah_id smallint not null references public.quran_surahs(id) on delete cascade,
  ayah_number integer not null
    constraint quran_ayahs_number_check check (ayah_number > 0),
  verse_key text not null,
  text_uthmani text not null,
  page_number integer
    constraint quran_ayahs_page_check check (page_number is null or page_number > 0),
  translations jsonb not null default '{}'::jsonb,
  provider_metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint quran_ayahs_surah_number_unique unique (surah_id, ayah_number),
  constraint quran_ayahs_verse_key_unique unique (verse_key)
);

create table public.quran_reciters (
  id bigint primary key,
  name text not null,
  style text,
  provider text not null default 'quran.com',
  provider_metadata jsonb not null default '{}'::jsonb,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.quran_audio_references (
  id bigint generated always as identity primary key,
  reciter_id bigint not null references public.quran_reciters(id) on delete cascade,
  surah_id smallint not null references public.quran_surahs(id) on delete cascade,
  provider_audio_url text not null
    constraint quran_audio_https_check check (provider_audio_url like 'https://%'),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint quran_audio_reference_unique unique (reciter_id, surah_id)
);

create table public.quran_bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  surah_id smallint not null references public.quran_surahs(id) on delete cascade,
  ayah_id bigint references public.quran_ayahs(id) on delete cascade,
  ayah_number integer not null
    constraint quran_bookmarks_ayah_check check (ayah_number > 0),
  collection_name text not null default 'مفضلاتي',
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint quran_bookmarks_unique unique (user_id, surah_id, ayah_number)
);

create table public.quran_reading_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  surah_id smallint not null references public.quran_surahs(id) on delete cascade,
  last_ayah_number integer not null
    constraint quran_progress_ayah_check check (last_ayah_number > 0),
  last_page_number integer
    constraint quran_progress_page_check check (last_page_number is null or last_page_number > 0),
  reading_status learning_status not null default 'in_progress',
  updated_at timestamptz not null default now(),
  primary key (user_id, surah_id)
);

create index quran_ayahs_surah_ayah_idx
  on public.quran_ayahs (surah_id, ayah_number);
create index quran_bookmarks_user_idx
  on public.quran_bookmarks (user_id, updated_at desc);
create index quran_reading_progress_user_idx
  on public.quran_reading_progress (user_id, updated_at desc);
