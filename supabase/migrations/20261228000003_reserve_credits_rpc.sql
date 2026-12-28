-- Draft 2026-12-28, NOT applied. Atomic credit reservation: closes the
-- balance-check-then-charge race where parallel requests each pass
-- balance>0 and jointly overdraw (charge is post-hoc, token-priced).
-- Apply AFTER 20261228000002 (charge_id unique index) and BEFORE deploying
-- functions that call reserve_credits.
--
-- reserve_credits: per-pool advisory xact lock serializes reservers; pool
-- predicate identical to get_credit_balance (20261003135208). Insufficient
-- balance inserts nothing. Idempotent on p_charge_id via the unique index:
-- a retry returns already_reserved instead of double-holding.
create or replace function public.reserve_credits(
  p_user_id uuid, p_team_id uuid, p_amount integer, p_reason text,
  p_charge_id text, p_metadata jsonb default '{}'::jsonb)
returns jsonb
language plpgsql security definer set search_path to 'public'
as $function$
declare v_balance integer; v_existing integer;
begin
  if p_amount is null or p_amount <= 0 then
    raise exception 'reserve amount must be positive';
  end if;
  perform pg_advisory_xact_lock(hashtext('credit_pool:' ||
    coalesce(p_team_id::text, p_user_id::text)));
  select count(*) into v_existing from public.credit_ledger
    where metadata ->> 'charge_id' = p_charge_id;
  if v_existing > 0 then
    return jsonb_build_object('ok', true, 'already_reserved', true);
  end if;
  select coalesce(sum(cl.delta), 0)::integer into v_balance
  from public.credit_ledger cl
  where (p_team_id is not null and cl.team_id = p_team_id)
     or (p_team_id is null and cl.user_id = p_user_id and cl.team_id is null);
  if v_balance < p_amount then
    return jsonb_build_object('ok', false, 'insufficient', true,
                              'balance', v_balance);
  end if;
  insert into public.credit_ledger (user_id, team_id, delta, reason, metadata)
  values (p_user_id, p_team_id, -p_amount, p_reason,
          coalesce(p_metadata, '{}'::jsonb) ||
          jsonb_build_object('charge_id', p_charge_id, 'kind', 'reserve'));
  return jsonb_build_object('ok', true, 'balance', v_balance - p_amount);
end;
$function$;
revoke all on function public.reserve_credits(uuid, uuid, integer, text, text, jsonb)
  from public, anon, authenticated;
grant execute on function public.reserve_credits(uuid, uuid, integer, text, text, jsonb)
  to service_role;

-- Orphan sweep: a reserve whose settle never landed (isolate crash) holds
-- its ceiling forever. Release reserves older than p_max_age with no
-- :release/:overage sibling; idempotent via charge_id unique index.
-- Scheduling this (pg_cron / routine) is a separate operator decision.
create or replace function public.release_stale_reservations(
  p_max_age interval default interval '1 hour')
returns integer
language plpgsql security definer set search_path to 'public'
as $function$
declare v_count integer;
begin
  with stale as (
    select r.user_id, r.team_id, r.reason, -r.delta as amount,
           r.metadata ->> 'charge_id' as cid
    from public.credit_ledger r
    where r.metadata ->> 'kind' = 'reserve'
      and r.created_at < now() - p_max_age
      and not exists (select 1 from public.credit_ledger s
        where s.metadata ->> 'charge_id' in
          ((r.metadata ->> 'charge_id') || ':release',
           (r.metadata ->> 'charge_id') || ':overage'))
  ), ins as (
    insert into public.credit_ledger (user_id, team_id, delta, reason, metadata)
    select user_id, team_id, amount, reason,
           jsonb_build_object('charge_id', cid || ':release',
                              'kind', 'release', 'stale_sweep', true)
    from stale
    on conflict do nothing
    returning 1)
  select count(*) into v_count from ins;
  return v_count;
end;
$function$;
revoke all on function public.release_stale_reservations(interval)
  from public, anon, authenticated;
grant execute on function public.release_stale_reservations(interval)
  to service_role;

-- get_monthly_spend netting fix: prior version summed -delta where
-- delta<0 across ALL reasons, so reserve(-ceiling)+release(+diff) would
-- count the ceiling, not actual spend. Net over usage reasons only;
-- purchases/refunds/admin adjustments no longer move the spend cap.
create or replace function public.get_monthly_spend(p_user_id uuid)
returns integer
language plpgsql stable security definer set search_path to 'public'
as $function$
begin
  if auth.role() <> 'service_role' and auth.uid() is distinct from p_user_id
     and not public.is_admin() then
    raise exception 'Forbidden';
  end if;
  return (
    select coalesce(sum(-cl.delta), 0)::integer
    from public.credit_ledger cl
    where cl.user_id = p_user_id
      and cl.reason in ('chat_usage','api_usage','routine','agent_task')
      and cl.created_at >= date_trunc('month', now())
  );
end;
$function$;
revoke all on function public.get_monthly_spend(uuid) from public, anon;
grant execute on function public.get_monthly_spend(uuid)
  to authenticated, service_role;
