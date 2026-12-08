-- Stage 03 safe seed data.
-- This file creates no Quran verses and no invented published religious content.

insert into public.content_categories (slug, name_ar, name_en, sort_order)
values
  ('prophet-stories', 'قصص الأنبياء', 'Stories of the Prophets', 10),
  ('islamic-history', 'التاريخ الإسلامي', 'Islamic History', 20),
  ('children-learning', 'تعليم الأطفال', 'Children''s Learning', 30),
  ('daily-learning', 'التعلم اليومي', 'Daily Learning', 40)
on conflict (slug) do update
set name_ar = excluded.name_ar,
    name_en = excluded.name_en,
    sort_order = excluded.sort_order,
    updated_at = now();

insert into public.app_settings (key, value, is_public)
values
  ('quran.provider', '{"provider":"quran.com","environment":"production"}'::jsonb, true),
  ('prayer.provider', '{"provider":"aladhan","environment":"production"}'::jsonb, true),
  ('content.review_required', '{"enabled":true}'::jsonb, false)
on conflict (key) do update
set value = excluded.value,
    is_public = excluded.is_public,
    updated_at = now();

-- No Quran metadata is seeded here.
-- Import quran_surahs/quran_ayahs only from Quran.com or an equivalent
-- licensed, verified data source, with source provenance recorded in provider_metadata.
