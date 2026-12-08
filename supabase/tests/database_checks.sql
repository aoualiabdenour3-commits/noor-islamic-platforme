-- Read-only structural checks for the Supabase SQL Editor.

do $$
declare
  expected_tables text[] := array[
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
    'learning_history',
    'user_activity_events',
    'content_assets',
    'content_review_events',
    'app_admin_roles',
    'app_settings',
    'admin_activity_logs'
  ];
  table_name text;
begin
  foreach table_name in array expected_tables
  loop
    if to_regclass(format('public.%I', table_name)) is null then
      raise exception 'Missing table: public.%', table_name;
    end if;

    if not exists (
      select 1
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public'
        and c.relname = table_name
        and c.relrowsecurity
    ) then
      raise exception 'RLS is not enabled: public.%', table_name;
    end if;
  end loop;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'quran_surahs_id_check'
  ) then
    raise exception 'Quran Surah ID constraint missing';
  end if;
end;
$$;

select
  t.table_name,
  c.relrowsecurity as rls_enabled,
  count(p.policyname) as policy_count
from information_schema.tables t
left join pg_class c
  on c.relname = t.table_name
left join pg_namespace n
  on n.oid = c.relnamespace
 and n.nspname = t.table_schema
left join pg_policies p
  on p.schemaname = t.table_schema
 and p.tablename = t.table_name
where t.table_schema = 'public'
group by t.table_name, c.relrowsecurity
order by t.table_name;
