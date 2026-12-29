-- moderate_testimonial fail-loud (2026-12-28 draft stack).
-- Prior body: p_approve NULL fell through CASE WHEN ... ELSE to
-- 'rejected' (silent destructive default), and a 0-row UPDATE
-- (NULL/unknown id, pending, already decided) returned void, so
-- admin.html reported success for a decision that never happened.
-- Same signature and void return: no DROP, no client break; errors
-- surface through the admin UI's existing alert path. A repeat of
-- the same decision is an idempotent no-op (double-click/retry),
-- the opposite decision or a pending row raises instead of
-- silently doing nothing. Decision still only from 'submitted';
-- approving a no-consent row remains allowed (approved is not
-- published; the manual copy step sees consent in the UI).
-- Rollback: revert (restores prior RPC body; no schema change).

CREATE OR REPLACE FUNCTION public.moderate_testimonial(p_id uuid, p_approve boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_updated int;
  v_status text;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  IF p_id IS NULL OR p_approve IS NULL THEN
    RAISE EXCEPTION 'p_id and p_approve are required'
      USING ERRCODE = '22023';
  END IF;

  UPDATE public.testimonials
  SET status = CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END
  WHERE id = p_id AND status = 'submitted';

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  IF v_updated > 0 THEN
    RETURN;
  END IF;

  SELECT t.status INTO v_status
  FROM public.testimonials t
  WHERE t.id = p_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Testimonial not found'
      USING ERRCODE = '22023';
  END IF;

  -- Idempotent repeat of the same decision (incl. re-approve after
  -- the manual publish step); anything else is a real conflict.
  IF (p_approve AND v_status IN ('approved', 'published'))
     OR (NOT p_approve AND v_status = 'rejected') THEN
    RETURN;
  END IF;

  RAISE EXCEPTION 'Testimonial is not awaiting moderation (status=%)', v_status
    USING ERRCODE = '55000';
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.moderate_testimonial(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.moderate_testimonial(uuid, boolean) TO authenticated;
