-- Live security verification checks.
-- Run in the Supabase SQL Editor with a database role that can inspect catalog.

do $$
declare
  table_name text;
  policy_count integer;
begin
  for table_name in
    select unnest(array[
      'profiles','user_preferences','quran_surahs','quran_ayahs',
      'quran_reciters','quran_audio_references','quran_bookmarks',
      'quran_reading_progress','prayer_locations','prayer_preferences',
      'content_categories','learning_stories','story_translations',
      'learning_lessons','lesson_translations','learning_activities',
      'learning_progress','learning_history','content_assets',
      'content_review_events','user_activity_events','app_admin_roles',
      'app_settings','admin_activity_logs'
    ])
  loop
    if to_regclass(format('public.%I', table_name)) is not null then
      if not exists (
        select 1
        from pg_class c
        join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public'
          and c.relname = table_name
          and c.relrowsecurity
      ) then
        raise exception 'RLS missing on public.%', table_name;
      end if;

      select count(*) into policy_count
      from pg_policies
      where schemaname = 'public'
        and tablename = table_name;

      if policy_count = 0 then
        raise exception 'No RLS policies on public.%', table_name;
      end if;
    end if;
  end loop;
end;
$$;

do $$
begin
  if not exists (
    select 1 from storage.buckets
    where id = 'noor-public-content' and not public
  ) then
    raise exception 'noor-public-content bucket is missing or not private';
  end if;

  if not exists (
    select 1 from storage.buckets
    where id = 'noor-private-content' and not public
  ) or not exists (
    select 1 from storage.buckets
    where id = 'noor-user-content' and not public
  ) then
    raise exception 'A required private content bucket is missing or public';
  end if;

  if not exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'is_public_content_asset'
      and p.prosecdef
  ) then
    raise exception 'Publication-gated content asset function is missing';
  end if;

  if not exists (
    select 1
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'noor public content read'
      and cmd = 'SELECT'
  ) then
    raise exception 'Publication-gated storage read policy is missing';
  end if;

  if has_table_privilege('anon', 'public.content_assets', 'SELECT') then
    raise exception 'Anonymous users must not be able to read content asset metadata';
  end if;

  if has_function_privilege('anon', 'public.publish_story(uuid,text)', 'EXECUTE')
    or has_function_privilege('anon', 'public.publish_lesson(uuid,text)', 'EXECUTE') then
    raise exception 'Anonymous users must not be able to execute publishing functions';
  end if;

  if has_table_privilege('anon', 'public.quran_ayahs', 'INSERT')
    or has_table_privilege('anon', 'public.quran_ayahs', 'UPDATE')
    or has_table_privilege('anon', 'public.quran_ayahs', 'DELETE')
    or has_table_privilege('authenticated', 'public.quran_ayahs', 'INSERT')
    or has_table_privilege('authenticated', 'public.quran_ayahs', 'UPDATE')
    or has_table_privilege('authenticated', 'public.quran_ayahs', 'DELETE') then
    raise exception 'Browser roles must not modify verified Quran verse text';
  end if;

  if has_table_privilege('authenticated', 'public.app_admin_roles', 'INSERT')
    or has_table_privilege('authenticated', 'public.app_admin_roles', 'UPDATE')
    or has_table_privilege('authenticated', 'public.app_admin_roles', 'DELETE')
    or has_table_privilege('anon', 'public.app_admin_roles', 'SELECT') then
    raise exception 'Users must not modify administrator roles';
  end if;

  if has_table_privilege('anon', 'public.user_activity_events', 'SELECT')
    or has_table_privilege('anon', 'public.user_activity_events', 'INSERT')
    or has_table_privilege('authenticated', 'public.user_activity_events', 'INSERT')
    or has_table_privilege('authenticated', 'public.user_activity_events', 'UPDATE')
    or has_table_privilege('authenticated', 'public.user_activity_events', 'DELETE')
    or has_function_privilege(
      'anon',
      'public.record_my_activity(text,text,date,jsonb)',
      'EXECUTE'
    )
    or has_function_privilege('anon', 'public.get_my_activity_stats(date)', 'EXECUTE') then
    raise exception 'Activity records must be private and immutable to browser roles';
  end if;

  if not has_table_privilege('authenticated', 'public.user_activity_events', 'SELECT')
    or not has_function_privilege(
      'authenticated',
      'public.record_my_activity(text,text,date,jsonb)',
      'EXECUTE'
    )
    or not has_function_privilege(
      'authenticated',
      'public.get_my_activity_stats(date)',
      'EXECUTE'
    ) then
    raise exception 'Authenticated users must access their own activity RPCs';
  end if;

  if has_table_privilege('authenticated', 'public.learning_stories', 'INSERT')
    or has_table_privilege('authenticated', 'public.learning_stories', 'UPDATE')
    or has_table_privilege('authenticated', 'public.learning_stories', 'DELETE')
    or has_table_privilege('authenticated', 'public.story_translations', 'INSERT')
    or has_table_privilege('authenticated', 'public.story_translations', 'UPDATE')
    or has_table_privilege('authenticated', 'public.story_translations', 'DELETE')
    or has_table_privilege('authenticated', 'public.learning_lessons', 'INSERT')
    or has_table_privilege('authenticated', 'public.learning_lessons', 'UPDATE')
    or has_table_privilege('authenticated', 'public.learning_lessons', 'DELETE')
    or has_table_privilege('authenticated', 'public.lesson_translations', 'INSERT')
    or has_table_privilege('authenticated', 'public.lesson_translations', 'UPDATE')
    or has_table_privilege('authenticated', 'public.lesson_translations', 'DELETE')
    or has_table_privilege('authenticated', 'public.learning_activities', 'INSERT')
    or has_table_privilege('authenticated', 'public.learning_activities', 'UPDATE')
    or has_table_privilege('authenticated', 'public.learning_activities', 'DELETE') then
    raise exception 'Editorial writes must use permission-checked RPCs';
  end if;

  if has_table_privilege('anon', 'public.admin_activity_logs', 'SELECT')
    or has_table_privilege('authenticated', 'public.admin_activity_logs', 'INSERT')
    or has_table_privilege('authenticated', 'public.admin_activity_logs', 'UPDATE')
    or has_table_privilege('authenticated', 'public.admin_activity_logs', 'DELETE') then
    raise exception 'Administrative logs must be private and append-only to application roles';
  end if;

  if has_function_privilege('anon', 'public.admin_dashboard_stats()', 'EXECUTE')
    or has_function_privilege('anon', 'public.admin_list_users(text,text,integer,integer)', 'EXECUTE')
    or has_function_privilege('anon', 'public.admin_set_content_status(text,uuid,text,text)', 'EXECUTE') then
    raise exception 'Anonymous users must not execute privileged admin functions';
  end if;

  if has_function_privilege('anon', 'public.save_my_avatar_config(jsonb)', 'EXECUTE')
    or not has_function_privilege(
      'authenticated',
      'public.save_my_avatar_config(jsonb)',
      'EXECUTE'
    ) then
    raise exception 'Avatar saves must be restricted to authenticated users';
  end if;

  if has_table_privilege('anon', 'public.welcome_email_deliveries', 'SELECT')
    or has_table_privilege('authenticated', 'public.welcome_email_deliveries', 'SELECT')
    or has_table_privilege('anon', 'public.welcome_email_deliveries', 'INSERT')
    or has_table_privilege('authenticated', 'public.welcome_email_deliveries', 'INSERT')
    or has_table_privilege('anon', 'public.welcome_email_deliveries', 'UPDATE')
    or has_table_privilege('authenticated', 'public.welcome_email_deliveries', 'UPDATE')
    or has_table_privilege('anon', 'public.welcome_email_deliveries', 'DELETE')
    or has_table_privilege('authenticated', 'public.welcome_email_deliveries', 'DELETE')
    or has_function_privilege('anon', 'public.claim_welcome_email(uuid)', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.claim_welcome_email(uuid)', 'EXECUTE')
    or not has_function_privilege(
      'service_role',
      'public.claim_welcome_email(uuid)',
      'EXECUTE'
    ) then
    raise exception 'Welcome email delivery records must be service-role only';
  end if;

  if has_function_privilege('anon', 'public.admin_save_activity(uuid,uuid,text,integer,jsonb)', 'EXECUTE')
    or has_function_privilege('anon', 'public.admin_set_activity_status(uuid,text,text)', 'EXECUTE')
    or has_function_privilege('anon', 'public.admin_set_content_category(text,uuid,uuid)', 'EXECUTE') then
    raise exception 'Anonymous users must not execute editorial admin functions';
  end if;
end;
$$;

select id, public, file_size_limit, allowed_mime_types
from storage.buckets
where id in (
  'noor-public-content',
  'noor-private-content',
  'noor-user-content'
)
order by id;

select schemaname, tablename, policyname, roles, cmd
from pg_policies
where schemaname in ('public', 'storage')
order by schemaname, tablename, policyname;
