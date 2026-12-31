// GitHub OAuth pilot pure logic (2026-12-31). Env-gated fail-closed:
// no client id/secret => not configured, no authorize URL, no exchange.
// Minimal read scopes only; any granted scope outside allowlist rejects
// BEFORE token storage. State is HMAC-signed, user-bound, 10-min expiry.
export const GITHUB_OAUTH_SCOPES = ["read:user", "repo:status", "read:org"] as const;
export const GITHUB_OAUTH_STATE_TTL_MS = 10 * 60 * 1000;

export function githubOAuthConfigured(env: Record<string, string | undefined>): boolean {
  return !!(env.GITHUB_OAUTH_CLIENT_ID && env.GITHUB_OAUTH_CLIENT_SECRET);
}
export function validateGrantedScopes(scope: unknown): { ok: boolean; scopes: string[]; problems: string[] } {
  const scopes = typeof scope === "string" ? scope.split(/[,\s]+/).filter(Boolean) : [];
  const problems = scopes.filter((s) => !(GITHUB_OAUTH_SCOPES as readonly string[]).includes(s))
    .map((s) => "scope_not_allowlisted:" + s);
  if (!scopes.length) problems.push("scopes_missing");
  return { ok: problems.length === 0, scopes, problems };
}
const b64url = (buf: Uint8Array) => btoa(String.fromCharCode(...buf)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
async function hmac(secret: string, msg: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64url(new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(msg))));
}
export async function signOAuthState(secret: string, userId: string, now = Date.now()): Promise<string> {
  const nonce = b64url(crypto.getRandomValues(new Uint8Array(16)));
  const payload = b64url(new TextEncoder().encode(JSON.stringify({ u: userId, exp: now + GITHUB_OAUTH_STATE_TTL_MS, n: nonce })));
  return payload + "." + await hmac(secret, payload);
}
export async function verifyOAuthState(secret: string, state: unknown, now = Date.now()): Promise<{ ok: boolean; userId?: string; reason?: string }> {
  if (typeof state !== "string" || state.length > 512) return { ok: false, reason: "state_malformed" };
  const [payload, sig] = state.split(".");
  if (!payload || !sig) return { ok: false, reason: "state_malformed" };
  const expected = await hmac(secret, payload);
  if (sig.length !== expected.length) return { ok: false, reason: "state_signature" };
  let diff = 0; for (let i = 0; i < sig.length; i++) diff |= sig.charCodeAt(i) ^ expected.charCodeAt(i);
  if (diff) return { ok: false, reason: "state_signature" };
  try {
    const p = JSON.parse(new TextDecoder().decode(unb64url(payload)));
    if (!p.u || typeof p.exp !== "number") return { ok: false, reason: "state_payload" };
    if (now > p.exp) return { ok: false, reason: "state_expired" };
    return { ok: true, userId: p.u };
  } catch { return { ok: false, reason: "state_payload" }; }
}
export function githubAuthorizeUrl(clientId: string, redirectUri: string, state: string): string {
  const q = new URLSearchParams({ client_id: clientId, redirect_uri: redirectUri, scope: GITHUB_OAUTH_SCOPES.join(" "), state, allow_signup: "false" });
  return "https://github.com/login/oauth/authorize?" + q.toString();
}
