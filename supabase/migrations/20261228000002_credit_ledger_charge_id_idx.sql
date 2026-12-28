-- Draft 2026-12-28, NOT applied. Apply BEFORE deploying functions that use
-- _shared/billing.ts chargeCredits(). Partial unique index makes usage-charge
-- retries idempotent: same metadata.charge_id can land at most once.
create unique index if not exists credit_ledger_charge_id_idx
  on public.credit_ledger ((metadata ->> 'charge_id'))
  where metadata ? 'charge_id';
