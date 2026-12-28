-- Draft 2026-12-28, NOT applied. Partial reserve for chat: hold
-- min(ceiling, balance) atomically instead of requiring balance >= ceiling.
-- Chat's worst-case ceiling (tool rounds + thinking final, opus ~184cr
-- output alone) exceeds the 100cr free grant, so a full-ceiling reserve
-- would 402 solo low-balance users who succeed today. Partial hold keeps
-- solo behavior identical (settle overage can still overdraw one turn, as
-- today's post-hoc charge does) while a parallel second request finds the
-- pool drained by the first hold and 402s before provider spend.
-- Apply AFTER 20261228000003 and BEFORE deploying chat/billing.ts changes.
-- p_allow_partial defaults false: existing 6-named-arg api-chat calls keep
-- full-ceiling semantics unchanged.
drop function if exists public.reserve_credits(uuid, uuid, integer, text, text, jsonb);
create or replace function public.reserve_credits(
  p_user_id uuid, p_team_id uuid, p_amount integer, p_reason text,
  p_charge_id text, p_metadata jsonb default '{}'::jsonb,
  p_allow_partial boolean default false)
returns jsonb
language plpgsql security definer set search_path to 'public'
as $function$
declare v_balance integer; v_existing integer; v_reserve integer;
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
  if v_balance < p_amount and not (p_allow_partial and v_balance > 0) then
    return jsonb_build_object('ok', false, 'insufficient', true,
                              'balance', v_balance);
  end if;
  v_reserve := least(p_amount, v_balance);
  insert into public.credit_ledger (user_id, team_id, delta, reason, metadata)
  values (p_user_id, p_team_id, -v_reserve, p_reason,
          coalesce(p_metadata, '{}'::jsonb) ||
          jsonb_build_object('charge_id', p_charge_id, 'kind', 'reserve',
                             'ceiling', p_amount));
  return jsonb_build_object('ok', true, 'balance', v_balance - v_reserve,
                            'reserved', v_reserve);
end;
$function$;
revoke all on function public.reserve_credits(uuid, uuid, integer, text, text, jsonb, boolean)
  from public, anon, authenticated;
grant execute on function public.reserve_credits(uuid, uuid, integer, text, text, jsonb, boolean)
  to service_role;
