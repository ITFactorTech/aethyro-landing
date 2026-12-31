// github-oauth pilot — per-user GitHub OAuth, env-gated fail-closed.
// Until Terry registers the OAuth app and sets GITHUB_OAUTH_CLIENT_ID /
// GITHUB_OAUTH_CLIENT_SECRET secrets, every action returns 503
// oauth_not_configured and nothing is stored. PAT connect (connector-proxy)
// remains the working path. Actions: begin (authed POST -> authorize_url),
// callback (GET from GitHub, HMAC state user-bound, scope allowlist checked
// before storage via existing encrypted store_integration_token RPC).
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2?target=deno";
import { githubAuthorizeUrl, githubOAuthConfigured, signOAuthState, validateGrantedScopes, verifyOAuthState } from "../_shared/github-oauth.ts";

const ALLOWED_ORIGINS = ["https://aethyro.com", "https://www.aethyro.com"];
const PREVIEW_ORIGIN_RE = /^https:\/\/[a-z0-9-]+-aethyro-landing\.[a-z0-9-]+\.workers\.dev$/;
function cors(req: Request) {
  const o = req.headers.get("Origin") || "";
  return { "Access-Control-Allow-Origin": ALLOWED_ORIGINS.includes(o) || PREVIEW_ORIGIN_RE.test(o) ? o : ALLOWED_ORIGINS[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Vary": "Origin" };
}
const env = (k: string) => Deno.env.get(k);
const redirectUri = () => env("GITHUB_OAUTH_REDIRECT_URI") || `${env("SUPABASE_URL")}/functions/v1/github-oauth?action=callback`;
const backToChat = (result: string) => new Response(null, { status: 302, headers: { Location: `https://aethyro.com/app/chat.html?github_oauth=${result}` } });

serve(async (req) => {
  const CORS = cors(req);
  const json = (d: any, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const url = new URL(req.url);
  const configured = githubOAuthConfigured({ GITHUB_OAUTH_CLIENT_ID: env("GITHUB_OAUTH_CLIENT_ID"), GITHUB_OAUTH_CLIENT_SECRET: env("GITHUB_OAUTH_CLIENT_SECRET") });

  if (req.method === "GET" && url.searchParams.get("action") === "callback") {
    if (!configured) return backToChat("not_configured");
    const code = url.searchParams.get("code") || "";
    const v = await verifyOAuthState(env("GITHUB_OAUTH_CLIENT_SECRET")!, url.searchParams.get("state"));
    if (!code || !v.ok) return backToChat("denied");
    try {
      const tokResp = await fetch("https://github.com/login/oauth/access_token", {
        method: "POST", headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({ client_id: env("GITHUB_OAUTH_CLIENT_ID"), client_secret: env("GITHUB_OAUTH_CLIENT_SECRET"), code, redirect_uri: redirectUri() }),
        signal: AbortSignal.timeout(10000),
      });
      const tok = await tokResp.json().catch(() => null);
      if (!tokResp.ok || !tok?.access_token) return backToChat("exchange_failed");
      const scopes = validateGrantedScopes(tok.scope);
      if (!scopes.ok) return backToChat("scope_rejected"); // never stored
      const meResp = await fetch("https://api.github.com/user", {
        headers: { Authorization: `Bearer ${tok.access_token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
        signal: AbortSignal.timeout(10000),
      });
      if (!meResp.ok) return backToChat("identity_failed");
      const me = await meResp.json();
      const admin = createClient(env("SUPABASE_URL")!, env("SUPABASE_SERVICE_ROLE_KEY")!);
      const { error } = await admin.rpc("store_integration_token", {
        p_user_id: v.userId, p_provider: "github", p_token: tok.access_token,
        p_metadata: { login: me.login, name: me.name, avatar_url: me.avatar_url, auth: "oauth", scopes: scopes.scopes },
      });
      return backToChat(error ? "store_failed" : "connected");
    } catch { return backToChat("exchange_failed"); }
  }

  if (req.method !== "POST") return json({ error: "Method Not Allowed" }, 405);
  let body: any; try { body = await req.json(); } catch { return json({ error: "Invalid JSON" }, 400); }
  if (body?.action === "status") return json({ configured, provider: "github", auth: "oauth", scopes: ["read:user", "repo:status", "read:org"] });
  if (body?.action !== "begin") return json({ error: "action must be 'begin' or 'status'" }, 400);
  if (!configured) return json({ error: "oauth_not_configured", gated_tap: "register_github_oauth_app_and_set_secrets" }, 503);
  const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/, "");
  if (!jwt) return json({ error: "Unauthorized" }, 401);
  const supaUser = createClient(env("SUPABASE_URL")!, env("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: `Bearer ${jwt}` } } });
  const { data: { user }, error } = await supaUser.auth.getUser();
  if (error || !user) return json({ error: "Unauthorized" }, 401);
  const state = await signOAuthState(env("GITHUB_OAUTH_CLIENT_SECRET")!, user.id);
  return json({ authorize_url: githubAuthorizeUrl(env("GITHUB_OAUTH_CLIENT_ID")!, redirectUri(), state) });
});
