-- admin_adjust_credits fail-loud bounds (2026-12-28 draft audit).
-- Before: p_amount NULL slipped past `p_amount = 0` (NULL comparison) into
-- a raw NOT NULL violation; NULL/unknown p_user_id surfaced raw NOT NULL /
-- FK errors; |p_amount| was unbounded, so one extra zero in the admin
-- modal minted/clawed back ~71x the largest credit pack (7,000) in a
-- single ledger row; p_reason was stored unbounded in metadata.note.
-- Now: clear errors before INSERT, |amount| capped at 100,000 (>14x the
-- largest pack -- split larger corrections deliberately), reason trimmed
-- and capped at 500 chars. Same signature, return keys, and grants;
-- body otherwise faithful to 20261008183940.
CREATE OR REPLACE FUNCTION public.admin_adjust_credits(
  p_user_id uuid,
  p_amount  integer,
  p_reason  text DEFAULT 'manual adjustment'::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'auth'
AS $function$
DECLARE
  v_new_balance bigint;
  v_reason text;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'User id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = p_user_id) THEN
    RAISE EXCEPTION 'User not found';
  END IF;

  IF p_amount IS NULL OR p_amount = 0 THEN
    RAISE EXCEPTION 'Amount must be non-zero';
  END IF;

  IF abs(p_amount) > 100000 THEN
    RAISE EXCEPTION 'Amount exceeds the 100000-credit adjustment cap; split the correction';
  END IF;

  v_reason := left(coalesce(nullif(btrim(p_reason), ''), 'manual adjustment'), 500);

  INSERT INTO credit_ledger (user_id, delta, reason, metadata)
  VALUES (p_user_id, p_amount, 'admin_adjustment', jsonb_build_object('note', v_reason));

  SELECT coalesce(sum(delta), 0) INTO v_new_balance
  FROM credit_ledger WHERE user_id = p_user_id;

  RETURN jsonb_build_object(
    'ok',          true,
    'user_id',     p_user_id,
    'delta',       p_amount,
    'new_balance', v_new_balance
  );
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.admin_adjust_credits(uuid, int, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_adjust_credits(uuid, int, text) TO authenticated;
