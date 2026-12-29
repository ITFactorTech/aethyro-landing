-- Admin RPC pagination bounds (2026-12-28 draft stack).
-- get_admin_users / get_agent_missions took p_page/p_limit raw:
-- p_limit NULL meant LIMIT NULL (unbounded -- every user email /
-- every mission goal+notes shipped to the admin DOM), a huge limit
-- did the same, p_limit 0 divided by zero computing pages, and a
-- negative limit/page errored or offset backwards. Admin-gated, so
-- this is a robustness/PII-payload bound, not a public hole. Same
-- signatures, return keys and grants; bodies otherwise faithful to
-- 20261017220211 (get_admin_users) and 20261008213346
-- (get_agent_missions). Limits clamp instead of raising so the sole
-- caller (app/admin.html, 25/50) is unaffected.
-- Rollback: revert (restores unvalidated RPCs; no schema change).

CREATE OR REPLACE FUNCTION public.get_admin_users(p_page integer DEFAULT 1, p_limit integer DEFAULT 25, p_search text DEFAULT NULL::text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'auth'
AS $function$
DECLARE
  v_page   int;
  v_limit  int;
  v_offset int;
  v_total  int;
  v_users  jsonb;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  v_page   := greatest(1, coalesce(p_page, 1));
  v_limit  := least(100, greatest(1, coalesce(p_limit, 25)));
  v_offset := (v_page - 1) * v_limit;

  SELECT count(*) INTO v_total
  FROM auth.users u
  WHERE p_search IS NULL OR u.email ILIKE '%' || p_search || '%';

  SELECT jsonb_agg(row) INTO v_users
  FROM (
    SELECT jsonb_build_object(
      'user_id',         u.id::text,
      'email',           u.email,
      'joined',          to_char(u.created_at, 'YYYY-MM-DD'),
      'provider',        coalesce(u.raw_app_meta_data ->> 'provider', 'email'),
      'messages',        (
        SELECT count(*) FROM messages m
        JOIN conversations c ON c.id = m.conversation_id
        WHERE c.user_id = u.id AND m.role = 'user'
      ),
      'conversations',   (SELECT count(*) FROM conversations c WHERE c.user_id = u.id),
      'credits_balance', (SELECT coalesce(sum(delta), 0) FROM credit_ledger cl WHERE cl.user_id = u.id),
      'credits_consumed',(SELECT coalesce(sum(abs(delta)), 0) FROM credit_ledger cl WHERE cl.user_id = u.id AND cl.delta < 0),
      'is_paid',         (SELECT count(*) > 0 FROM credit_ledger cl WHERE cl.user_id = u.id AND cl.delta > 0 AND cl.reason = 'purchase'),
      'last_active',     (
        SELECT to_char(max(m.created_at), 'YYYY-MM-DD') FROM messages m
        JOIN conversations c ON c.id = m.conversation_id
        WHERE c.user_id = u.id AND m.role = 'user'
      )
    ) AS row
    FROM auth.users u
    WHERE p_search IS NULL OR u.email ILIKE '%' || p_search || '%'
    ORDER BY u.created_at DESC
    LIMIT v_limit OFFSET v_offset
  ) t;

  RETURN jsonb_build_object(
    'users', coalesce(v_users, '[]'::jsonb),
    'total', v_total,
    'page',  v_page,
    'pages', CASE WHEN v_total = 0 THEN 1 ELSE ceil(v_total::numeric / v_limit) END
  );
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.get_admin_users(int, int, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_admin_users(int, int, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_agent_missions(p_limit int DEFAULT 50)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'auth'
AS $function$
DECLARE
  v_limit       int;
  v_missions    jsonb;
  v_by_division jsonb;
  v_total       int;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  v_limit := least(200, greatest(1, coalesce(p_limit, 50)));

  SELECT count(*) INTO v_total FROM public.agent_missions;

  SELECT jsonb_agg(row) INTO v_missions
  FROM (
    SELECT jsonb_build_object(
      'id',         m.id,
      'division',   m.division,
      'goal',       m.goal,
      'scope',      m.scope,
      'pr_url',     m.pr_url,
      'outcome',    m.outcome,
      'value_tag',  m.value_tag,
      'notes',      m.notes,
      'created_at', to_char(m.created_at, 'YYYY-MM-DD HH24:MI'),
      'updated_at', to_char(m.updated_at, 'YYYY-MM-DD HH24:MI')
    ) AS row
    FROM public.agent_missions m
    ORDER BY m.created_at DESC
    LIMIT v_limit
  ) t;

  SELECT jsonb_agg(row ORDER BY row->>'division') INTO v_by_division
  FROM (
    SELECT jsonb_build_object(
      'division', division,
      'total',    count(*),
      'merged',   count(*) FILTER (WHERE outcome = 'merged'),
      'rejected', count(*) FILTER (WHERE outcome IN ('rejected','closed'))
    ) AS row
    FROM public.agent_missions
    GROUP BY division
  ) t;

  RETURN jsonb_build_object(
    'total',       v_total,
    'missions',    coalesce(v_missions, '[]'::jsonb),
    'by_division', coalesce(v_by_division, '[]'::jsonb)
  );
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.get_agent_missions(int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_agent_missions(int) TO authenticated;
