create or replace function public.save_my_avatar_config(p_avatar_config jsonb)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  avatar_category text;
  avatar_variant integer;
begin
  if current_user_id is null then
    raise exception 'Authentication is required.' using errcode = '28000';
  end if;

  if p_avatar_config is null
    or jsonb_typeof(p_avatar_config) is distinct from 'object'
    or jsonb_typeof(p_avatar_config->'version') is distinct from 'number'
    or p_avatar_config->>'version' <> '1'
    or jsonb_typeof(p_avatar_config->'category') is distinct from 'string'
    or p_avatar_config->>'category' not in ('brother', 'sister')
    or jsonb_typeof(p_avatar_config->'variant') is distinct from 'number'
    or p_avatar_config->>'variant' !~ '^(0|[1-9][0-9]*)$'
    or jsonb_typeof(p_avatar_config->'seed') is distinct from 'string' then
    raise exception 'Invalid avatar configuration.' using errcode = '22023';
  end if;

  avatar_category := p_avatar_config->>'category';
  avatar_variant := (p_avatar_config->>'variant')::integer;
  if avatar_variant not between 0 and 11
    or p_avatar_config->>'seed' <>
      'noor-avatar-v1:' || avatar_category || ':' || avatar_variant::text then
    raise exception 'Invalid avatar configuration.' using errcode = '22023';
  end if;

  insert into public.profiles as existing_profile (id, account_settings)
  values (
    current_user_id,
    jsonb_build_object('avatar', p_avatar_config)
  )
  on conflict (id) do update
    set account_settings =
      existing_profile.account_settings || jsonb_build_object('avatar', p_avatar_config),
      updated_at = now();

  return true;
end;
$$;

revoke all on function public.save_my_avatar_config(jsonb) from public, anon;
grant execute on function public.save_my_avatar_config(jsonb) to authenticated;
