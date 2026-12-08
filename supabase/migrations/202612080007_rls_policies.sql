alter table public.profiles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.quran_surahs enable row level security;
alter table public.quran_ayahs enable row level security;
alter table public.quran_reciters enable row level security;
alter table public.quran_audio_references enable row level security;
alter table public.quran_bookmarks enable row level security;
alter table public.quran_reading_progress enable row level security;
alter table public.prayer_locations enable row level security;
alter table public.prayer_preferences enable row level security;
alter table public.content_categories enable row level security;
alter table public.learning_stories enable row level security;
alter table public.story_translations enable row level security;
alter table public.learning_lessons enable row level security;
alter table public.lesson_translations enable row level security;
alter table public.learning_activities enable row level security;
alter table public.learning_progress enable row level security;
alter table public.learning_history enable row level security;
alter table public.app_admin_roles enable row level security;
alter table public.app_settings enable row level security;
alter table public.admin_activity_logs enable row level security;

grant usage on schema public to anon, authenticated;

grant select on
  public.quran_surahs,
  public.quran_ayahs,
  public.quran_reciters,
  public.quran_audio_references,
  public.content_categories,
  public.learning_stories,
  public.story_translations,
  public.learning_lessons,
  public.lesson_translations,
  public.learning_activities
to anon, authenticated;

grant select on public.app_settings to anon, authenticated;

grant select, insert, update, delete on
  public.profiles,
  public.user_preferences,
  public.quran_bookmarks,
  public.quran_reading_progress,
  public.prayer_locations,
  public.prayer_preferences,
  public.learning_progress,
  public.learning_history
to authenticated;

grant select on public.app_admin_roles to authenticated;
grant select, insert, update, delete on public.admin_activity_logs to authenticated;

grant select, insert, update, delete on
  public.quran_surahs,
  public.quran_ayahs,
  public.quran_reciters,
  public.quran_audio_references,
  public.content_categories,
  public.learning_stories,
  public.story_translations,
  public.learning_lessons,
  public.lesson_translations,
  public.learning_activities,
  public.app_settings
to authenticated;

grant usage, select on sequence public.quran_audio_references_id_seq to authenticated;
grant usage, select on sequence public.learning_history_id_seq to authenticated;
grant usage, select on sequence public.admin_activity_logs_id_seq to authenticated;

-- Identity
create policy profiles_select_own
  on public.profiles for select
  to authenticated
  using (id = auth.uid());

create policy profiles_insert_own
  on public.profiles for insert
  to authenticated
  with check (id = auth.uid());

create policy profiles_update_own
  on public.profiles for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

create policy preferences_select_own
  on public.user_preferences for select
  to authenticated
  using (user_id = auth.uid());

create policy preferences_insert_own
  on public.user_preferences for insert
  to authenticated
  with check (user_id = auth.uid());

create policy preferences_update_own
  on public.user_preferences for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy preferences_delete_own
  on public.user_preferences for delete
  to authenticated
  using (user_id = auth.uid());

-- Public Quran metadata and audio references
create policy quran_surahs_public_read
  on public.quran_surahs for select
  to anon, authenticated
  using (true);

create policy quran_ayahs_public_read
  on public.quran_ayahs for select
  to anon, authenticated
  using (true);

create policy quran_reciters_public_read
  on public.quran_reciters for select
  to anon, authenticated
  using (active);

create policy quran_audio_public_read
  on public.quran_audio_references for select
  to anon, authenticated
  using (active);

create policy quran_surahs_editor_write
  on public.quran_surahs for all
  to authenticated
  using (public.is_noor_editor())
  with check (public.is_noor_editor());

create policy quran_ayahs_editor_write
  on public.quran_ayahs for all
  to authenticated
  using (public.is_noor_editor())
  with check (public.is_noor_editor());

create policy quran_reciters_editor_write
  on public.quran_reciters for all
  to authenticated
  using (public.is_noor_editor())
  with check (public.is_noor_editor());

create policy quran_audio_editor_write
  on public.quran_audio_references for all
  to authenticated
  using (public.is_noor_editor())
  with check (public.is_noor_editor());

-- Private Quran records
create policy quran_bookmarks_select_own
  on public.quran_bookmarks for select
  to authenticated
  using (user_id = auth.uid());

create policy quran_bookmarks_insert_own
  on public.quran_bookmarks for insert
  to authenticated
  with check (user_id = auth.uid());

create policy quran_bookmarks_update_own
  on public.quran_bookmarks for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy quran_bookmarks_delete_own
  on public.quran_bookmarks for delete
  to authenticated
  using (user_id = auth.uid());

create policy quran_progress_select_own
  on public.quran_reading_progress for select
  to authenticated
  using (user_id = auth.uid());

create policy quran_progress_insert_own
  on public.quran_reading_progress for insert
  to authenticated
  with check (user_id = auth.uid());

create policy quran_progress_update_own
  on public.quran_reading_progress for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy quran_progress_delete_own
  on public.quran_reading_progress for delete
  to authenticated
  using (user_id = auth.uid());

-- Prayer private records
create policy prayer_locations_select_own
  on public.prayer_locations for select
  to authenticated
  using (user_id = auth.uid());

create policy prayer_locations_insert_own
  on public.prayer_locations for insert
  to authenticated
  with check (user_id = auth.uid());

create policy prayer_locations_update_own
  on public.prayer_locations for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy prayer_locations_delete_own
  on public.prayer_locations for delete
  to authenticated
  using (user_id = auth.uid());

create policy prayer_preferences_select_own
  on public.prayer_preferences for select
  to authenticated
  using (user_id = auth.uid());

create policy prayer_preferences_insert_own
  on public.prayer_preferences for insert
  to authenticated
  with check (user_id = auth.uid());

create policy prayer_preferences_update_own
  on public.prayer_preferences for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy prayer_preferences_delete_own
  on public.prayer_preferences for delete
  to authenticated
  using (user_id = auth.uid());

-- Published public learning content
create policy categories_public_read
  on public.content_categories for select
  to anon, authenticated
  using (active);

create policy stories_public_read
  on public.learning_stories for select
  to anon, authenticated
  using (publishing_status = 'published' and not is_sample);

create policy story_translations_public_read
  on public.story_translations for select
  to anon, authenticated
  using (
    exists (
      select 1
      from public.learning_stories s
      where s.id = story_id
        and s.publishing_status = 'published'
        and not s.is_sample
    )
  );

create policy lessons_public_read
  on public.learning_lessons for select
  to anon, authenticated
  using (publishing_status = 'published' and not is_sample);

create policy lesson_translations_public_read
  on public.lesson_translations for select
  to anon, authenticated
  using (
    exists (
      select 1
      from public.learning_lessons l
      where l.id = lesson_id
        and l.publishing_status = 'published'
        and not l.is_sample
    )
  );

create policy activities_public_read
  on public.learning_activities for select
  to anon, authenticated
  using (
    publishing_status = 'published'
    and exists (
      select 1
      from public.learning_lessons l
      where l.id = lesson_id
        and l.publishing_status = 'published'
        and not l.is_sample
    )
  );

create policy categories_editor_write
  on public.content_categories for all
  to authenticated
  using (public.is_noor_editor())
  with check (public.is_noor_editor());

create policy stories_editor_write
  on public.learning_stories for all
  to authenticated
  using (public.is_noor_editor())
  with check (public.is_noor_editor());

create policy story_translations_editor_write
  on public.story_translations for all
  to authenticated
  using (public.is_noor_editor())
  with check (public.is_noor_editor());

create policy lessons_editor_write
  on public.learning_lessons for all
  to authenticated
  using (public.is_noor_editor())
  with check (public.is_noor_editor());

create policy lesson_translations_editor_write
  on public.lesson_translations for all
  to authenticated
  using (public.is_noor_editor())
  with check (public.is_noor_editor());

create policy activities_editor_write
  on public.learning_activities for all
  to authenticated
  using (public.is_noor_editor())
  with check (public.is_noor_editor());

-- Private learning progress
create policy learning_progress_select_own
  on public.learning_progress for select
  to authenticated
  using (user_id = auth.uid());

create policy learning_progress_insert_own
  on public.learning_progress for insert
  to authenticated
  with check (user_id = auth.uid());

create policy learning_progress_update_own
  on public.learning_progress for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy learning_progress_delete_own
  on public.learning_progress for delete
  to authenticated
  using (user_id = auth.uid());

create policy learning_history_select_own
  on public.learning_history for select
  to authenticated
  using (user_id = auth.uid());

create policy learning_history_insert_own
  on public.learning_history for insert
  to authenticated
  with check (user_id = auth.uid());

create policy learning_history_update_own
  on public.learning_history for update
  to authenticated
  using (user_id = auth.uid());

create policy learning_history_delete_own
  on public.learning_history for delete
  to authenticated
  using (user_id = auth.uid());

-- Admin roles and settings
create policy app_admin_roles_select_own
  on public.app_admin_roles for select
  to authenticated
  using (user_id = auth.uid());

create policy app_settings_public_read
  on public.app_settings for select
  to anon, authenticated
  using (is_public);

create policy app_settings_admin_read
  on public.app_settings for select
  to authenticated
  using (public.is_noor_admin());

create policy app_settings_admin_write
  on public.app_settings for all
  to authenticated
  using (public.is_noor_admin())
  with check (public.is_noor_admin());

create policy admin_activity_select
  on public.admin_activity_logs for select
  to authenticated
  using (public.is_noor_admin());

create policy admin_activity_insert
  on public.admin_activity_logs for insert
  to authenticated
  with check (public.is_noor_admin() and actor_id = auth.uid());

create policy admin_activity_delete
  on public.admin_activity_logs for delete
  to authenticated
  using (public.is_noor_admin());
