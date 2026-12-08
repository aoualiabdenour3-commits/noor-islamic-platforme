create table public.content_categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name_ar text not null,
  name_en text,
  sort_order integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.learning_stories (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.content_categories(id) on delete set null,
  slug text not null unique,
  age_group text not null default 'all'
    constraint learning_stories_age_group_check
    check (age_group in ('children', 'teen', 'adult', 'all')),
  publishing_status publishing_status not null default 'draft',
  is_sample boolean not null default false,
  featured_image_path text,
  source_references jsonb not null default '[]'::jsonb,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  constraint learning_stories_source_object_check
    check (jsonb_typeof(source_references) = 'array')
);

create table public.story_translations (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references public.learning_stories(id) on delete cascade,
  language text not null
    constraint story_translations_language_check check (language in ('ar', 'en')),
  title text not null,
  summary text,
  body text,
  lesson text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint story_translations_unique unique (story_id, language)
);

create table public.learning_lessons (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.content_categories(id) on delete set null,
  slug text not null unique,
  age_group text not null default 'all'
    constraint learning_lessons_age_group_check
    check (age_group in ('children', 'teen', 'adult', 'all')),
  publishing_status publishing_status not null default 'draft',
  is_sample boolean not null default false,
  estimated_minutes smallint
    constraint learning_lessons_minutes_check
    check (estimated_minutes is null or estimated_minutes between 1 and 1440),
  sort_order integer not null default 0,
  source_references jsonb not null default '[]'::jsonb,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null
);

create table public.lesson_translations (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.learning_lessons(id) on delete cascade,
  language text not null
    constraint lesson_translations_language_check check (language in ('ar', 'en')),
  title text not null,
  summary text,
  body text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint lesson_translations_unique unique (lesson_id, language)
);

create table public.learning_activities (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.learning_lessons(id) on delete cascade,
  activity_type text not null
    constraint learning_activities_type_check
    check (activity_type in ('quiz', 'reflection', 'task', 'vocabulary')),
  sort_order integer not null default 0,
  configuration jsonb not null default '{}'::jsonb
    constraint learning_activity_configuration_check
    check (jsonb_typeof(configuration) = 'object'),
  publishing_status publishing_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.learning_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  lesson_id uuid not null references public.learning_lessons(id) on delete cascade,
  status learning_status not null default 'not_started',
  progress_percent smallint not null default 0
    constraint learning_progress_percent_check
    check (progress_percent between 0 and 100),
  started_at timestamptz,
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

create table public.learning_history (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  lesson_id uuid references public.learning_lessons(id) on delete set null,
  activity_id uuid references public.learning_activities(id) on delete set null,
  event_type text not null,
  event_data jsonb not null default '{}'::jsonb,
  occurred_at timestamptz not null default now()
);

create index learning_stories_published_idx
  on public.learning_stories (publishing_status, published_at desc);
create index learning_lessons_published_idx
  on public.learning_lessons (publishing_status, published_at desc);
create index learning_progress_user_idx
  on public.learning_progress (user_id, updated_at desc);
create index learning_history_user_idx
  on public.learning_history (user_id, occurred_at desc);
