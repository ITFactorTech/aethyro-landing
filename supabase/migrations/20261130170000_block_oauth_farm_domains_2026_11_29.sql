-- Block the three domains of the 2026-11-29 Google-OAuth sign-up wave (data only, no
-- schema or function change).
--
-- Why: the blocklist withholds the signup bonus, refuses a referral redeemed from a
-- listed domain, and (send-welcome-email v6) stops welcome / drip mail to it. This wave
-- signed up through "Sign in with Google", which the email-only human check does not
-- cover, so the domains were not listed and each of the 42 accounts got the 100-credit
-- bonus and 3 queued onboarding emails.
--
-- Evidence (live counts 2026-11-30): dvpanel.com 11, mail.minebases.com 15, nxtjs.dev 16
-- accounts, first 2026-11-29 04:38Z, one about every 25 minutes; all identity provider
-- google, all confirmed; 0 stored conversations, 0 referral events, 0 routines, 0
-- purchases, 0 admins, 0 team members; only 4 chat messages in total (direct calls to the
-- chat function, no stored conversation). Exact match only: no subdomain, no other domain,
-- and no existing account's data is touched by THIS migration.
--
-- Already applied live on 2026-11-30 at the owner's request (the same INSERT, plus 42
-- offsetting credit_ledger rows of -4,296 credits in total, note 'farm cleanup
-- 2026-11-30'); this file records it so a from-scratch replay matches. Idempotent.
INSERT INTO public.bonus_blocked_domains (domain, reason) VALUES
  ('dvpanel.com',
   'Google-OAuth sign-up wave 2026-11-29: same-domain burst, 0 stored conversations (owner-approved 2026-11-30).'),
  ('mail.minebases.com',
   'Google-OAuth sign-up wave 2026-11-29: same-domain burst, 0 stored conversations (owner-approved 2026-11-30).'),
  ('nxtjs.dev',
   'Google-OAuth sign-up wave 2026-11-29: same-domain burst, 0 stored conversations (owner-approved 2026-11-30).')
ON CONFLICT (domain) DO NOTHING;
