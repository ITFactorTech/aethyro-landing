-- Newsletter broadcast claim (2026-12-28 draft): send-newsletter had no
-- idempotency, so a double-click / timeout-retry / re-POST re-broadcast
-- an issue to the whole list. broadcast_claimed_at is claimed atomically
-- before the first Resend chunk; broadcast_sent_at/recipients record a
-- completed broadcast. Deliberately NO backfill: an issue prepared but
-- not yet sent must remain sendable, so the claim only prevents a
-- second broadcast from deploy onward. Deploy BEFORE the updated
-- function (function first fails closed 503 on the missing column --
-- broadcast blocked, never duplicated).
ALTER TABLE public.newsletter_issues
  ADD COLUMN IF NOT EXISTS broadcast_claimed_at timestamptz,
  ADD COLUMN IF NOT EXISTS broadcast_sent_at timestamptz,
  ADD COLUMN IF NOT EXISTS broadcast_recipients integer;
