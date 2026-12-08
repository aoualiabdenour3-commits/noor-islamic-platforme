create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'profiles',
    'user_preferences',
    'quran_surahs',
    'quran_ayahs',
    'quran_reciters',
    'quran_audio_references',
    'quran_bookmarks',
    'quran_reading_progress',
    'prayer_locations',
    'prayer_preferences',
    'content_categories',
    'learning_stories',
    'story_translations',
    'learning_lessons',
    'lesson_translations',
    'learning_activities',
    'learning_progress',
    'app_settings'
  ]
  loop
    execute format(
      'create trigger set_updated_at_%s before update on public.%I for each row execute function public.set_updated_at()',
      table_name,
      table_name
    );
  end loop;
end;
$$;
