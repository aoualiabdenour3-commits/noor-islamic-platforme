# NOOR Database Relationships

## Identity

- `auth.users.id` -> `profiles.id`
- `auth.users.id` -> `user_preferences.user_id`
- Profile and preferences are cascade-deleted with the auth account.

## Quran

- `quran_surahs.id` -> `quran_ayahs.surah_id`
- `quran_surahs.id` -> `quran_audio_references.surah_id`
- `quran_reciters.id` -> `quran_audio_references.reciter_id`
- `auth.users.id` -> `quran_bookmarks.user_id`
- `quran_surahs.id` -> `quran_bookmarks.surah_id`
- `quran_ayahs.id` -> `quran_bookmarks.ayah_id` (nullable)
- `auth.users.id` -> `quran_reading_progress.user_id`
- `quran_surahs.id` -> `quran_reading_progress.surah_id`

One Surah has many Ayahs. A user has one reading-progress row per Surah and
cannot create duplicate bookmark rows for the same Surah/Ayah.

## Prayer

- `auth.users.id` -> `prayer_locations.user_id`
- `auth.users.id` -> `prayer_preferences.user_id`

Prayer locations are private. The database stores preferences and coordinates;
it does not cache inaccurate static prayer times.

## Learning content

- `content_categories.id` -> `learning_stories.category_id`
- `content_categories.id` -> `learning_lessons.category_id`
- `learning_stories.id` -> `story_translations.story_id`
- `learning_lessons.id` -> `lesson_translations.lesson_id`
- `learning_lessons.id` -> `learning_activities.lesson_id`
- `auth.users.id` -> `learning_progress.user_id`
- `learning_lessons.id` -> `learning_progress.lesson_id`
- `auth.users.id` -> `learning_history.user_id`

Translations have one row per story/lesson and language. Public policies expose
only published, non-sample content.

## Administration

- `app_admin_roles.user_id` points to an authenticated user.
- `app_settings.updated_by` and `learning_stories.created_by` track editors.
- `admin_activity_logs.actor_id` points to the acting authenticated user.
