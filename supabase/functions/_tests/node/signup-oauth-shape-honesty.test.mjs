// Signup OAuth shape honesty (2027-01-01 q30 0606): signup.html
// GitHub/Google handlers showed raw r.error.message and left the
// button disabled silently on a malformed no-error result. auth-js
// signInWithOAuth success: {data:{provider,url},error:null}.
// Run: node supabase/functions/_tests/node/signup-oauth-shape-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const signup = readFileSync(new URL("app/signup.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };
const start = signup.indexOf("function oauthResultState(r){");
const end = signup.indexOf("\n  document.getElementById('githubBtn')", start);
assert.ok(start > 0 && end > start);
const { oauthResultState } =
  new Function(signup.slice(start, end) + "\nreturn {oauthResultState};")();
t("auth-js success shape confirms redirect", () => {
  assert.equal(oauthResultState({ data: { provider: "github", url: "https://x/auth" }, error: null }), "redirect");
  assert.equal(oauthResultState({ data: { provider: "google", url: "https://x/auth" }, error: null }), "redirect");
});
t("null/string/array result is unknown, no throw", () => {
  for (const r of [null, undefined, "ok", 200, [{ error: null }]])
    assert.equal(oauthResultState(r), "unknown");
});
t("malformed success shape never confirms redirect", () => {
  for (const r of [{}, { data: null, error: null }, { data: {}, error: null },
    { data: { url: "" }, error: null }, { data: { url: 42 }, error: null },
    { data: [], error: null }, { data: { url: "https://x" } },
    { data: { url: "https://x" }, error: undefined }])
    assert.equal(oauthResultState(r), "unknown");
});
t("429 is rate; other coded errors confirmed", () => {
  assert.equal(oauthResultState({ data: null, error: { status: 429, message: "x" } }), "rate");
  assert.equal(oauthResultState({ data: null, error: { status: 500, message: "x" } }), "error");
  assert.equal(oauthResultState({ data: null, error: { status: 400, message: "x" } }), "error");
});
t("malformed/status-0 errors are unknown", () => {
  for (const r of [{ data: null, error: "boom" }, { data: null, error: {} },
    { data: null, error: { status: 0, message: "fetch failed" } },
    { data: null, error: { status: "429" } }, { data: null, error: { status: 429.5 } },
    { data: null, error: { status: 302 } }])
    assert.equal(oauthResultState(r), "unknown");
});
t("source: both handlers gated, no raw message, restore on non-redirect", () => {
  const oauth = signup.slice(start, signup.indexOf("document.getElementById('magicBtn')"));
  assert.ok(!oauth.includes("r.error.message"));
  assert.equal((oauth.match(/state==='redirect'\) return/g) || []).length, 2);
  assert.equal((oauth.match(/oauthBtn\.disabled=false/g) || []).length, 4);
  assert.match(oauth, /could not confirm that sign-up started/);
  assert.ok(!signup.includes("r.error.message"));
});
console.log(`signup-oauth-shape-honesty: ${n}/${n} PASS`);
