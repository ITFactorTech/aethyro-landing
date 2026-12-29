-- get_testimonials bounded rows (2026-12-28 draft stack).
-- Prior body jsonb_agg'd every testimonial ever requested (joined to
-- auth.users for email) with no LIMIT, and the sole caller
-- (app/admin.html loadReviews, p_status NULL) rendered all of it --
-- including 'pending' rows it never displays. Payload and DOM grew
-- unbounded; a junk p_status silently returned rows=[] beside
-- full-table counts. Same signature, return keys and grants: no
-- DROP, no client break. Rows now cap at 200 with priority ordering
-- (submitted oldest-waiting first, so the cap cuts decided history
-- before it can hide actionable work), p_status NULL excludes the
-- never-rendered pending rows (counts.requested still reports
-- them), one extra row is fetched to report truncated honestly,
-- and p_status outside the table's CHECK values raises.
-- Rollback: revert (restores unbounded RPC; no schema change).

CREATE OR REPLACE FUNCTION public.get_testimonials(p_status text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'auth'
AS $function$
DECLARE
  v_rows jsonb;
  v_counts jsonb;
  v_fetched int;
  c_limit CONSTANT int := 200;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  IF p_status IS NOT NULL
     AND p_status NOT IN ('pending', 'submitted', 'approved', 'rejected', 'published') THEN
    RAISE EXCEPTION 'Unknown testimonial status: %', p_status
      USING ERRCODE = '22023';
  END IF;

  WITH capped AS (
    SELECT
      jsonb_build_object(
        'id',           t.id,
        'user_id',      t.user_id,
        'email',        u.email,
        'requested_at', to_char(t.requested_at, 'YYYY-MM-DD HH24:MI'),
        'submitted_at', to_char(t.submitted_at, 'YYYY-MM-DD HH24:MI'),
        'content',      t.content,
        'display_name', t.display_name,
        'consent',      t.consent,
        'status',       t.status
      ) AS row,
      row_number() OVER (
        ORDER BY
          CASE t.status WHEN 'submitted' THEN 0 WHEN 'pending' THEN 1 ELSE 2 END,
          CASE WHEN t.status = 'submitted' THEN t.submitted_at END ASC NULLS LAST,
          t.requested_at DESC
      ) AS rn
    FROM public.testimonials t
    JOIN auth.users u ON u.id = t.user_id
    WHERE (p_status IS NULL AND t.status <> 'pending')
       OR t.status = p_status
    ORDER BY rn
    LIMIT c_limit + 1
  )
  SELECT
    coalesce(jsonb_agg(row ORDER BY rn) FILTER (WHERE rn <= c_limit), '[]'::jsonb),
    count(*)::int
  INTO v_rows, v_fetched
  FROM capped;

  SELECT jsonb_build_object(
    'requested', count(*) FILTER (WHERE status = 'pending'),
    'submitted', count(*) FILTER (WHERE status = 'submitted'),
    'approved',  count(*) FILTER (WHERE status IN ('approved','published')),
    'rejected',  count(*) FILTER (WHERE status = 'rejected'),
    'total',     count(*)
  ) INTO v_counts
  FROM public.testimonials;

  RETURN jsonb_build_object(
    'rows',      v_rows,
    'counts',    v_counts,
    'truncated', v_fetched > c_limit,
    'row_limit', c_limit
  );
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.get_testimonials(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_testimonials(text) TO authenticated;
