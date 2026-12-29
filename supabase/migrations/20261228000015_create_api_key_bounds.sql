-- create_api_key bounds (2026-12-29 draft audit).
-- Before: p_name was stored unbounded (the dashboard's maxlength=60 is
-- client-only) and key count per user was unbounded. api-chat's rate
-- limit is per key id, so minting N keys multiplied a user's effective
-- rate cap N-fold, besides unbounded api_keys rows.
-- Now: name trimmed and capped at 60 chars (fail-loud, matching the UI),
-- max 20 keys per user (existing holders above 20 are grandfathered --
-- only new creation blocks, revoking frees a slot). A per-user advisory
-- xact lock serializes concurrent creates so the count check cannot be
-- raced. Same signature, return shape, and grants as 20260928213714;
-- body otherwise faithful.
CREATE OR REPLACE FUNCTION public.create_api_key(p_name text DEFAULT NULL)
RETURNS TABLE(id uuid, name text, key_prefix text, plaintext_key text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_raw    text;
  v_hash   text;
  v_prefix text;
  v_name   text;
  v_id     uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  v_name := coalesce(nullif(trim(p_name), ''), 'API key');
  IF length(v_name) > 60 THEN
    RAISE EXCEPTION 'API key name must be 60 characters or fewer';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('create_api_key:' || auth.uid()::text));
  IF (SELECT count(*) FROM public.api_keys WHERE user_id = auth.uid()) >= 20 THEN
    RAISE EXCEPTION 'API key limit reached (20); revoke an existing key first';
  END IF;

  v_raw    := 'ak_live_' || encode(extensions.gen_random_bytes(24), 'hex');
  v_hash   := encode(extensions.digest(v_raw, 'sha256'), 'hex');
  v_prefix := left(v_raw, 16);

  INSERT INTO public.api_keys (user_id, name, key_prefix, key_hash)
  VALUES (auth.uid(), v_name, v_prefix, v_hash)
  RETURNING api_keys.id INTO v_id;

  RETURN QUERY SELECT v_id, v_name, v_prefix, v_raw;
END;
$$;

REVOKE ALL ON FUNCTION public.create_api_key(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_api_key(text) TO authenticated;
