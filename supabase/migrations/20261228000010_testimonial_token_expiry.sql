-- Testimonial token expiry (2026-12-28 draft stack).
-- feedback.html already told users a link "may have expired", but no
-- expiry existed: any token ever issued stayed a valid write
-- credential for that user's testimonial slot forever, and submit
-- accepted any status, not just pending. TTL: 90 days from
-- coalesce(email_sent_at, requested_at) — keep in sync with
-- TESTIMONIAL_TOKEN_TTL_DAYS in _shared/testimonial-token.ts.
-- Depends on migration 20261228000009 (email_sent_at); deploy after
-- it. Existing pending links older than 90 days expire on deploy —
-- intended; the page already offers reply-by-email as fallback.
-- Rollback: revert (restores prior RPC bodies; no schema change).

CREATE OR REPLACE FUNCTION public.check_testimonial_token(p_token text)
RETURNS TABLE(valid boolean, already_submitted boolean)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.role() <> 'service_role' THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  -- Submitted stays valid=true: feedback.html checks valid before
  -- already_submitted to show its "already got it" state.
  RETURN QUERY
    SELECT (t.submitted_at IS NOT NULL)
             OR (t.status = 'pending'
                 AND coalesce(t.email_sent_at, t.requested_at)
                     > now() - interval '90 days'),
           (t.submitted_at IS NOT NULL)
    FROM public.testimonials t
    WHERE t.token = p_token;

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, false;
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION public.check_testimonial_token(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_testimonial_token(text) TO service_role;

CREATE OR REPLACE FUNCTION public.submit_testimonial_response(
  p_token text,
  p_content text,
  p_display_name text,
  p_consent boolean
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_updated int;
BEGIN
  IF auth.role() <> 'service_role' THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  UPDATE public.testimonials
  SET content = p_content,
      display_name = NULLIF(trim(p_display_name), ''),
      consent = p_consent,
      submitted_at = now(),
      status = 'submitted'
  WHERE token = p_token
    AND status = 'pending'
    AND submitted_at IS NULL
    AND coalesce(email_sent_at, requested_at)
        > now() - interval '90 days';

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN v_updated > 0;
END;
$function$;

REVOKE ALL ON FUNCTION public.submit_testimonial_response(text, text, text, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_testimonial_response(text, text, text, boolean) TO service_role;
