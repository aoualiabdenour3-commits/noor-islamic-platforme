create table public.welcome_email_deliveries (
  user_id uuid primary key references auth.users(id) on delete cascade,
  status text not null
    constraint welcome_email_deliveries_status_check
    check (status in ('sending', 'sent', 'failed')),
  attempt_count integer not null default 1
    constraint welcome_email_deliveries_attempt_count_check
    check (attempt_count > 0),
  last_attempt_at timestamptz not null default now(),
  sent_at timestamptz,
  provider_message_id text,
  last_error text
);

alter table public.welcome_email_deliveries enable row level security;
revoke all on table public.welcome_email_deliveries from public, anon, authenticated;
grant all on table public.welcome_email_deliveries to service_role;

create or replace function public.claim_welcome_email(p_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  claimed boolean;
begin
  insert into public.welcome_email_deliveries as current_delivery (
    user_id,
    status,
    attempt_count,
    last_attempt_at
  )
  values (p_user_id, 'sending', 1, pg_catalog.now())
  on conflict (user_id) do update
  set status = 'sending',
      attempt_count = current_delivery.attempt_count + 1,
      last_attempt_at = pg_catalog.now(),
      sent_at = null,
      provider_message_id = null,
      last_error = null
  where current_delivery.status = 'failed'
    or (
      current_delivery.status = 'sending'
      and current_delivery.last_attempt_at < pg_catalog.now() - interval '10 minutes'
    )
  returning true into claimed;

  return coalesce(claimed, false);
end;
$$;

revoke all on function public.claim_welcome_email(uuid) from public, anon, authenticated;
grant execute on function public.claim_welcome_email(uuid) to service_role;
