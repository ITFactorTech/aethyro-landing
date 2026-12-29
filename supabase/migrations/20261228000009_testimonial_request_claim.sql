-- Testimonial request claim (2026-12-28 draft): the once-ever row was
-- inserted BEFORE send-testimonial-request ran, so any failure after
-- insert (invoke error swallowed by chat, user lookup, Resend !ok)
-- burned the ask forever, while a duplicate invoke could double-send
-- the "you won't get this email again" mail (send fn verified neither
-- token<->user match nor a sent claim). email_claimed_at is a 10-min
-- pre-send lease claimed atomically by the send fn; email_sent_at is
-- the permanent mark. Backfill BOTH = requested_at for existing rows:
-- sent-vs-orphaned is indistinguishable for them, so conservatively
-- nobody already asked is ever re-mailed (old orphans stay as-is).
-- request_testimonial_if_eligible now re-returns the token for a
-- pending row that was never sent and whose lease is absent/expired,
-- so the next chat retries a failed send instead of losing it.
-- Deploy BEFORE the updated function (function first fails closed
-- 503 on the missing columns; no mail sent, retry after migration).
ALTER TABLE public.testimonials
  ADD COLUMN IF NOT EXISTS email_claimed_at timestamptz,
  ADD COLUMN IF NOT EXISTS email_sent_at timestamptz;

UPDATE public.testimonials
SET email_claimed_at = requested_at,
    email_sent_at = requested_at
WHERE email_sent_at IS NULL;

CREATE OR REPLACE FUNCTION public.request_testimonial_if_eligible(p_user_id uuid)
RETURNS TABLE(should_send boolean, request_token text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  v_msg_count int;
  v_days int;
  v_token text;
  v_inserted_token text;
  v_existing_token text;
BEGIN
  IF auth.role() <> 'service_role' THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  -- Already asked: only re-offer the token if the request email was
  -- never sent and no send lease is live (failed/never-attempted send
  -- retries on the next chat; the send fn's atomic claim still
  -- guarantees at most one actual email).
  SELECT t.token INTO v_existing_token
  FROM public.testimonials t
  WHERE t.user_id = p_user_id
    AND t.status = 'pending'
    AND t.submitted_at IS NULL
    AND t.email_sent_at IS NULL
    AND (t.email_claimed_at IS NULL
         OR t.email_claimed_at < now() - interval '10 minutes');
  IF v_existing_token IS NOT NULL THEN
    RETURN QUERY SELECT true, v_existing_token;
    RETURN;
  END IF;
  IF EXISTS (SELECT 1 FROM public.testimonials t WHERE t.user_id = p_user_id) THEN
    RETURN QUERY SELECT false, NULL::text;
    RETURN;
  END IF;

  SELECT count(*), count(DISTINCT m.created_at::date)
    INTO v_msg_count, v_days
  FROM public.messages m
  JOIN public.conversations c ON c.id = m.conversation_id
  WHERE c.user_id = p_user_id AND m.role = 'user';

  IF v_msg_count < 10 AND v_days < 2 THEN
    RETURN QUERY SELECT false, NULL::text;
    RETURN;
  END IF;

  v_token := encode(extensions.gen_random_bytes(24), 'hex');

  INSERT INTO public.testimonials (user_id, requested_at, token, status)
  VALUES (p_user_id, now(), v_token, 'pending')
  ON CONFLICT (user_id) DO NOTHING
  RETURNING token INTO v_inserted_token;

  IF v_inserted_token IS NULL THEN
    RETURN QUERY SELECT false, NULL::text;
  ELSE
    RETURN QUERY SELECT true, v_inserted_token;
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION public.request_testimonial_if_eligible(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.request_testimonial_if_eligible(uuid) TO service_role;
