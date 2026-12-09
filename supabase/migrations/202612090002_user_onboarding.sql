create or replace function public.save_my_onboarding_config(p_onboarding_config jsonb)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  interest text;
  topic text;
  avatar_id text;
  age_group text;
  v_reciter_id integer;
  v_display_name text;
  v_preferred_language text;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = '28000';
  end if;
  if p_onboarding_config is null
    or jsonb_typeof(p_onboarding_config) is distinct from 'object'
    or jsonb_typeof(p_onboarding_config->'version') is distinct from 'number'
    or p_onboarding_config->>'version' <> '1'
    or jsonb_typeof(p_onboarding_config->'completed') is distinct from 'boolean'
    or jsonb_typeof(p_onboarding_config->'displayName') is distinct from 'string'
    or jsonb_typeof(p_onboarding_config->'avatarId') is distinct from 'string'
    or jsonb_typeof(p_onboarding_config->'avatar') is distinct from 'object'
    or jsonb_typeof(p_onboarding_config->'language') is distinct from 'string'
    or p_onboarding_config->>'language' not in ('ar', 'en')
    or jsonb_typeof(p_onboarding_config->'interests') is distinct from 'array'
    or jsonb_typeof(p_onboarding_config->'learningTopics') is distinct from 'array'
    or jsonb_typeof(p_onboarding_config->'dailyQuranGoal') is distinct from 'number'
    or p_onboarding_config->>'dailyQuranGoal' !~ '^[0-9]+$'
    or jsonb_typeof(p_onboarding_config->'notifications') is distinct from 'object' then
    raise exception 'Invalid onboarding configuration.' using errcode = '22023';
  end if;

  v_display_name := left(trim(p_onboarding_config->>'displayName'), 30);
  v_preferred_language := p_onboarding_config->>'language';
  avatar_id := p_onboarding_config->>'avatarId';
  age_group := p_onboarding_config->>'ageGroup';

  if avatar_id not in (
    'person-brother-0', 'person-brother-3', 'person-brother-7',
    'person-sister-0', 'person-sister-3', 'person-sister-7',
    'pattern-geometric', 'pattern-star', 'pattern-arch', 'pattern-rosette',
    'symbol-crescent', 'symbol-lantern', 'initial-emerald', 'initial-gold'
  ) then
    raise exception 'Invalid avatar selection.' using errcode = '22023';
  end if;
  if jsonb_array_length(p_onboarding_config->'interests') > 7
    or jsonb_array_length(p_onboarding_config->'learningTopics') > 6
    or (p_onboarding_config->>'dailyQuranGoal')::integer not between 1 and 100 then
    raise exception 'Invalid onboarding preference values.' using errcode = '22023';
  end if;

  for interest in select jsonb_array_elements_text(p_onboarding_config->'interests') loop
    if interest not in (
      'quran', 'adhkar', 'stories', 'learn', 'prayer', 'hadith', 'history'
    ) then
      raise exception 'Invalid interest selection.' using errcode = '22023';
    end if;
  end loop;
  for topic in select jsonb_array_elements_text(p_onboarding_config->'learningTopics') loop
    if topic not in ('tafsir', 'seerah', 'fiqh', 'arabic', 'hadith', 'history') then
      raise exception 'Invalid learning topic selection.' using errcode = '22023';
    end if;
  end loop;

  if jsonb_typeof(p_onboarding_config->'ageGroup') is distinct from 'null' then
    if jsonb_typeof(p_onboarding_config->'ageGroup') is distinct from 'string'
      or age_group not in ('under-13', '13-17', '18-24', '25-34', '35-54', '55-plus') then
      raise exception 'Invalid age group.' using errcode = '22023';
    end if;
  end if;
  if jsonb_typeof(p_onboarding_config->'reciterId') is distinct from 'null' then
    if jsonb_typeof(p_onboarding_config->'reciterId') is distinct from 'number'
      or p_onboarding_config->>'reciterId' !~ '^[0-9]+$' then
      raise exception 'Invalid reciter selection.' using errcode = '22023';
    end if;
    v_reciter_id := (p_onboarding_config->>'reciterId')::integer;
    if v_reciter_id < 1 then
      raise exception 'Invalid reciter selection.' using errcode = '22023';
    end if;
  end if;
  if jsonb_typeof(p_onboarding_config->'notifications'->'prayer') is distinct from 'boolean'
    or jsonb_typeof(p_onboarding_config->'notifications'->'quran') is distinct from 'boolean'
    or jsonb_typeof(p_onboarding_config->'notifications'->'adhkar') is distinct from 'boolean'
    or jsonb_typeof(p_onboarding_config->'notifications'->'verse') is distinct from 'boolean' then
    raise exception 'Invalid notification preferences.' using errcode = '22023';
  end if;

  insert into public.profiles as existing_profile (
    id,
    display_name,
    preferred_language,
    account_settings
  )
  values (
    current_user_id,
    nullif(v_display_name, ''),
    v_preferred_language,
    jsonb_build_object(
      'onboarding', p_onboarding_config,
      'avatar', p_onboarding_config->'avatar'
    )
  )
  on conflict (id) do update
    set display_name = coalesce(nullif(v_display_name, ''), existing_profile.display_name),
        preferred_language = excluded.preferred_language,
        account_settings = existing_profile.account_settings || jsonb_build_object(
          'onboarding', p_onboarding_config,
          'avatar', p_onboarding_config->'avatar'
        ),
        updated_at = now();

  insert into public.user_preferences (user_id, daily_wird_goal, daily_wird_unit)
  values (current_user_id, (p_onboarding_config->>'dailyQuranGoal')::integer, 'verses')
  on conflict (user_id) do update
    set daily_wird_goal = excluded.daily_wird_goal,
        daily_wird_unit = excluded.daily_wird_unit,
        updated_at = now();

  return true;
end;
$$;

revoke all on function public.save_my_onboarding_config(jsonb) from public, anon;
grant execute on function public.save_my_onboarding_config(jsonb) to authenticated;
