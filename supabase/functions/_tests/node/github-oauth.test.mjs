// GitHub OAuth pilot: fail-closed config, scope allowlist, signed state.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };
const m = await import(new URL("supabase/functions/_shared/github-oauth.ts", root).href);

await t("unconfigured until both secrets present", () => {
  assert.equal(m.githubOAuthConfigured({}), false);
  assert.equal(m.githubOAuthConfigured({ GITHUB_OAUTH_CLIENT_ID: "x" }), false);
  assert.equal(m.githubOAuthConfigured({ GITHUB_OAUTH_CLIENT_ID: "x", GITHUB_OAUTH_CLIENT_SECRET: "y" }), true);
});
await t("scope allowlist: minimal read only, escalation rejected", () => {
  assert.equal(m.validateGrantedScopes("read:user,repo:status,read:org").ok, true);
  for (const s of ["repo", "read:user,repo", "admin:org", "workflow", "", null, 42])
    assert.equal(m.validateGrantedScopes(s).ok, false, String(s));
});
await t("state signed, user-bound, expiry + tamper rejected", async () => {
  const s = await m.signOAuthState("secret", "user-1", 1000);
  assert.deepEqual(await m.verifyOAuthState("secret", s, 2000), { ok: true, userId: "user-1" });
  assert.equal((await m.verifyOAuthState("wrong", s, 2000)).ok, false);
  assert.equal((await m.verifyOAuthState("secret", s, 1000 + m.GITHUB_OAUTH_STATE_TTL_MS + 1)).reason, "state_expired");
  assert.equal((await m.verifyOAuthState("secret", s.slice(0, -2) + "aa", 2000)).ok, false);
  assert.equal((await m.verifyOAuthState("secret", null, 2000)).ok, false);
});
await t("authorize url carries only minimal scopes", () => {
  const u = new URL(m.githubAuthorizeUrl("cid", "https://x/cb", "st"));
  assert.equal(u.searchParams.get("scope"), "read:user repo:status read:org");
  assert.equal(u.searchParams.get("state"), "st");
});
await t("wiring: fail-closed 503, scope check before store, config verify_jwt false", () => {
  const fn = read("supabase/functions/github-oauth/index.ts");
  assert.ok(fn.includes("oauth_not_configured"));
  assert.ok(fn.indexOf("validateGrantedScopes(tok.scope)") < fn.indexOf("rpc(\"store_integration_token\""));
  assert.ok(read("supabase/config.toml").includes("[functions.github-oauth]\nverify_jwt = false"));
  assert.ok(read("app/chat.html").includes("ghOAuthBtn"));
});
console.log(`${n} tests passed`);
