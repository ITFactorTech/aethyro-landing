// Sign-out shape honesty (2027-01-01 q30 1306): dashboard.html
// redirected to login (claiming signed out) on any signOut result
// without a truthy r.error — including null/{}/{error:undefined}
// malformed results where the session may persist — and put raw
// r.error.message in the button title. auth-js signOut success:
// {error:null}.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const dash = readFileSync(new URL("app/dashboard.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };
const start = dash.indexOf("function signOutResultState(r){");
const end = dash.indexOf("\n      $('signout').onclick", start);
assert.ok(start > 0 && end > start);
const { signOutResultState } =
  new Function(dash.slice(start, end) + "\nreturn {signOutResultState};")();
t("auth-js success shape confirms signed-out", () => {
  assert.equal(signOutResultState({ error: null }), "signed-out");
});
t("null/string/array result is unknown, no throw", () => {
  for (const r of [null, undefined, "ok", 200, [{ error: null }]])
    assert.equal(signOutResultState(r), "unknown");
});
t("malformed no-error result never confirms signed-out", () => {
  for (const r of [{}, { error: undefined }, { error: 0 }, { error: "" },
    { error: false }, { data: {}, error: undefined }])
    assert.equal(signOutResultState(r), "unknown");
});
t("coded errors are confirmed error", () => {
  assert.equal(signOutResultState({ error: { status: 401, message: "x" } }), "error");
  assert.equal(signOutResultState({ error: { status: 500, message: "x" } }), "error");
});
t("malformed/status-0 errors are unknown", () => {
  for (const r of [{ error: "boom" }, { error: {} },
    { error: { status: 0, message: "fetch failed" } },
    { error: { status: "401" } }, { error: { status: 401.5 } },
    { error: { status: 302 } }])
    assert.equal(signOutResultState(r), "unknown");
});
t("source: redirect gated on signed-out, no raw message, retry restored", () => {
  const block = dash.slice(start, dash.indexOf("done = true;", start));
  assert.ok(!block.includes("r.error.message"));
  assert.match(block, /signOutResultState\(r\)!=='signed-out'/);
  assert.match(block, /btn\.disabled=false; btn\.textContent='Sign out failed — retry'/);
  assert.match(block, /could not be confirmed — you may still be signed in/);
  assert.equal((block.match(/location\.href = '\.\/login\.html'/g) || []).length, 1);
});
console.log(`signout-shape-honesty: ${n}/${n} PASS`);
