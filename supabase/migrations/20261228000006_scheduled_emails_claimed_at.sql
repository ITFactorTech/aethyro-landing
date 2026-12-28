-- Onboarding email claim (2026-12-28 draft): the cron marks
-- scheduled_emails.sent=true before calling send-onboarding-email, and
-- the function accepted any caller for 24h after that mark, so a known
-- account email could be re-mailed unlimited times. claimed_at is the
-- one-time consumption of a dispatch: the function atomically claims
-- it before sending. Backfill closes the repeat window for dispatches
-- older than 10 minutes (assumed handled); a cron call still in flight
-- can claim once. Deploy this BEFORE the updated function (function
-- first fails closed on the missing column).
ALTER TABLE public.scheduled_emails
  ADD COLUMN IF NOT EXISTS claimed_at timestamptz;

UPDATE public.scheduled_emails
SET claimed_at = sent_at
WHERE sent = true
  AND claimed_at IS NULL
  AND sent_at < now() - interval '10 minutes';
