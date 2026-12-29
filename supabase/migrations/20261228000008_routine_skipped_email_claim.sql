-- Routine skipped-email claim (2026-12-28 draft): the no-credits
-- skipped branch of send-routine-result-email had no cooldown, so an
-- hourly routine on an empty balance mailed on every skipped slot
-- (24x/day, indefinitely). skipped_email_warned_at is claimed
-- atomically before Resend (null or older than 24h), bounding it to
-- one skipped mail per routine per day. Deliberately NO backfill:
-- the first skip after deploy mails once, then the cooldown applies.
-- Deploy BEFORE the updated function (function first fails closed
-- 503 on the missing column -- skipped mail paused, never spammed;
-- result mail unaffected). Caller (run-routines routine_id) is
-- additive and safe in either order.
ALTER TABLE public.user_routines
  ADD COLUMN IF NOT EXISTS skipped_email_warned_at timestamptz;
