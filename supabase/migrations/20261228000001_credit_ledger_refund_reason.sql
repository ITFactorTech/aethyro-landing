-- P1 (2026-12-28 draft, NOT applied): allow reason='refund' ledger rows for
-- charge.refunded credit revocation, idempotent per cumulative refund state.
-- Apply BEFORE deploying the stripe-webhook charge.refunded handler.
alter table public.credit_ledger
  drop constraint if exists credit_ledger_reason_check;
alter table public.credit_ledger
  add constraint credit_ledger_reason_check
  -- Full set: prior enum (20260928213714) PLUS refund. Narrowing this list
  -- silently breaks every dropped reason's inserts (23514, unchecked) --
  -- the exact live incident fixed by 20260928155303. Never drop a reason.
  check (reason in ('purchase','chat_usage','signup_bonus','admin_adjustment',
                    'referral_bonus','routine','agent_task','api_usage','refund'));

create unique index if not exists credit_ledger_refund_session_idx
  on public.credit_ledger (stripe_session_id)
  where reason = 'refund';
