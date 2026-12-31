# GitHub OAuth live pilot — draft complete, env-gated (2026-12-31)

Chosen over Promo6: connectors = user value/income; another bounded family
has diminishing proof value after Promo5.

## Already live before this lane
Per-user GitHub/Notion PAT connect via `connector-proxy`, encrypted token
storage (`store_integration_token`), read operations list_repos/issues/
search_code/read_file/list_prs, rate limits, disconnect. Terry's account is
never a shared backend.

## Built this lane
- `supabase/functions/github-oauth/` — begin (authed) + callback (GitHub
  redirect), HMAC-signed user-bound 10-min state, minimal read scopes
  `read:user repo:status read:org`, granted-scope allowlist checked BEFORE
  encrypted storage, identity verified via /user, redirect back to chat.
- `supabase/functions/_shared/github-oauth.ts` pure logic + 5/5 node tests
  (fail-closed config, scope escalation rejected, state tamper/expiry).
- Chat Integrations: "Connect with GitHub (OAuth)" button; honest
  not-configured toast; PAT path unchanged.
- `supabase/config.toml`: github-oauth verify_jwt=false (callback has no
  Supabase JWT; begin verifies user JWT in-function).

## Fail-closed until Terry's gated tap
No OAuth app registered, no secrets set: begin returns 503
`oauth_not_configured`, callback stores nothing. To activate (Terry tap):
1. Register GitHub OAuth app, callback URL
   `https://uzmdqbtflcpikjdrggqc.supabase.co/functions/v1/github-oauth?action=callback`
2. Set Supabase secrets GITHUB_OAUTH_CLIENT_ID / GITHUB_OAUTH_CLIENT_SECRET
   (secure entry, never chat).
3. Terry-only real read pilot, receipt counts only, then second user.

## Honest limits
Minimal scopes = identity/public-repo level; private repo contents/issues
need broader scope = separate tap, not silently widened. State is signed
but not single-use stored (GitHub code is single-use; 10-min expiry);
production state store is a hardening follow-up. No write actions.
