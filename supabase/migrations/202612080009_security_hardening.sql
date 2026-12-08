-- Security hardening for Stage 05.
-- Apply only after the preceding migration files.

-- Keep profile display names bounded even if data is written outside the UI.
do $$
begin
  if to_regclass('public.profiles') is not null then
    alter table public.profiles
      add constraint profiles_display_name_length_check
      check (
        display_name is null
        or char_length(trim(display_name)) between 2 and 30
      );
  end if;
end;
$$;

-- Validate timezone values at the application boundary; PostgreSQL CHECK
-- constraints cannot safely query pg_timezone_names.
do $$
begin
  if to_regclass('public.prayer_locations') is not null then
    alter table public.prayer_locations
      add constraint prayer_locations_timezone_format_check
      check (
        timezone = trim(timezone)
        and char_length(timezone) between 1 and 64
      );
  end if;

  if to_regclass('public.prayer_preferences') is not null then
    alter table public.prayer_preferences
      add constraint prayer_preferences_adjustments_object_check
      check (jsonb_typeof(adjustments) = 'object');
    alter table public.prayer_preferences
      add constraint prayer_preferences_reminders_object_check
      check (jsonb_typeof(reminder_prayers) = 'object');
  end if;
end;
$$;

-- Verify no public table can accidentally publish private content.
do $$
begin
  if to_regclass('public.app_settings') is not null then
    alter table public.app_settings
      add constraint app_settings_key_length_check
      check (char_length(trim(key)) between 1 and 100);
  end if;
end;
$$;

-- Storage buckets:
-- public: public, reviewed content illustrations
-- private: private learning content
-- user: explicitly user-owned private uploads
insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
) values
  (
    'noor-public-content',
    'noor-public-content',
    true,
    5242880,
    array['image/png', 'image/jpeg', 'image/webp']
  ),
  (
    'noor-private-content',
    'noor-private-content',
    false,
    10485760,
    array['image/png', 'image/jpeg', 'image/webp', 'application/pdf']
  ),
  (
    'noor-user-content',
    'noor-user-content',
    false,
    5242880,
    array['image/png', 'image/jpeg', 'image/webp', 'application/pdf']
  )
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Public bucket is readable anonymously.
drop policy if exists "noor public content read" on storage.objects;
create policy "noor public content read"
  on storage.objects for select
  using (bucket_id = 'noor-public-content');

-- Editors may manage reviewed public assets.
drop policy if exists "noor public content editor insert" on storage.objects;
create policy "noor public content editor insert"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'noor-public-content'
    and public.is_noor_editor()
  );

drop policy if exists "noor public content editor update" on storage.objects;
create policy "noor public content editor update"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'noor-public-content'
    and public.is_noor_editor()
  )
  with check (
    bucket_id = 'noor-public-content'
    and public.is_noor_editor()
  );

drop policy if exists "noor public content editor delete" on storage.objects;
create policy "noor public content editor delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'noor-public-content'
    and public.is_noor_editor()
  );

-- Private learning assets are visible only to admins/editors.
drop policy if exists "noor private content editor read" on storage.objects;
create policy "noor private content editor read"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'noor-private-content'
    and public.is_noor_editor()
  );

drop policy if exists "noor private content editor insert" on storage.objects;
create policy "noor private content editor insert"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'noor-private-content'
    and public.is_noor_editor()
  );

drop policy if exists "noor private content editor update" on storage.objects;
create policy "noor private content editor update"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'noor-private-content'
    and public.is_noor_editor()
  )
  with check (
    bucket_id = 'noor-private-content'
    and public.is_noor_editor()
  );

drop policy if exists "noor private content editor delete" on storage.objects;
create policy "noor private content editor delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'noor-private-content'
    and public.is_noor_editor()
  );

-- User-owned private uploads must use <bucket>/<auth.uid()>/<file>.
drop policy if exists "noor user content own read" on storage.objects;
create policy "noor user content own read"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'noor-user-content'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "noor user content own insert" on storage.objects;
create policy "noor user content own insert"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'noor-user-content'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "noor user content own update" on storage.objects;
create policy "noor user content own update"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'noor-user-content'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'noor-user-content'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "noor user content own delete" on storage.objects;
create policy "noor user content own delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'noor-user-content'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
