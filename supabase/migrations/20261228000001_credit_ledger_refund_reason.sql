-- P1 (2026-12-28 draft, NOT applied): allow reason='refund' ledger rows for
-- charge.refunded credit revocation, idempotent per cumulative refund state.
-- Apply BEFORE deploying the stripe-webhook charge.refunded handler.
alter table public.credit_ledger
  drop constraint if exists credit_ledger_reason_check;
alter table public.credit_ledger
  add constraint credit_ledger_reason_check
  check (reason in ('purchase','chat_usage','signup_bonus','admin_adjustment','refund'));

create unique index if not exists credit_ledger_refund_session_idx
  on public.credit_ledger (stripe_session_id)
  where reason = 'refund';
