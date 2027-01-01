// Dashboard getSession shape honesty (2027-01-01 q30 1336):
// dashboard.html init proceeded on any truthy data.session (a session
// without user.id/email then threw raw err.message, or queries ran
// with an undefined user id) and redirected to login on any falsy or
// missing session, including malformed/errored results, claiming
// signed-out when the state was unknown. Only error===null + session
// object with non-empty access_token + user with non-empty string id
// proves signed-in; only error===null + session===null proves
// signed-out; everything else is unknown and stays with generic copy.
// Run: node supabase/functions/_tests/node/dashboard-getsession-shape-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const dash = readFileSync(new URL("app/dashboard.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };
const start = dash.indexOf("function dashboardSessionState(r){");
const end = dash.indexOf("\n  (async function(){", start);
assert.ok(start > 0 && end > start);
const { dashboardSessionState } =
  new Function(dash.slice(start, end) + "\nreturn {dashboardSessionState};")();
const good = { access_token: "tok", user: { id: "u1", email: "a@b.c" } };
t("auth-js session shape confirms signed-in", () => {
  assert.equal(dashboardSessionState({ data: { session: good }, error: null }), "signed-in");
});
t("signed-out shape (session null, error null) confirms signed-out", () => {
  assert.equal(dashboardSessionState({ data: { session: null }, error: null }), "signed-out");
});
t("truthy-but-malformed session is unknown, never signed-in", () => {
  for (const s of ["tok", 1, true, {}, [], { access_token: "tok" },
    { access_token: "tok", user: null }, { access_token: "tok", user: {} },
    { access_token: "tok", user: { id: "" } },
    { access_token: "tok", user: { id: 42 } },
    { access_token: "", user: { id: "u1" } },
    { access_token: 42, user: { id: "u1" } },
    { user: { id: "u1" } }])
    assert.equal(dashboardSessionState({ data: { session: s }, error: null }), "unknown");
});
t("malformed result is unknown, never signed-out, no throw", () => {
  for (const r of [null, undefined, "ok", 200, [], {},
    { data: null, error: null }, { data: "x", error: null },
    { data: [], error: null }, { data: {}, error: null },
    { data: { session: undefined }, error: null },
    { data: { session: null } },
    { data: { session: null }, error: undefined }])
    assert.equal(dashboardSessionState(r), "unknown");
});
t("error alongside any session state is unknown", () => {
  for (const r of [
    { data: { session: good }, error: { status: 500, message: "x" } },
    { data: { session: null }, error: { status: 401, message: "x" } },
    { data: { session: good }, error: "boom" },
    { data: { session: null }, error: 0 }])
    assert.equal(dashboardSessionState(r), "unknown");
});
t("source: gate wired, old truthy/throw lines gone, no raw message", () => {
  assert.ok(!dash.includes("if(s.error) throw s.error;"));
  assert.ok(!dash.includes("var session=s.data && s.data.session;"));
  const block = dash.slice(start, dash.indexOf("// Fetch all data in parallel", start));
  assert.match(block, /try\{ s=await supabase\.auth\.getSession\(\); \}catch\(e\)\{ s=null; \}/);
  assert.match(block, /if\(sessionState==='signed-out'\)\{ location\.replace\('\.\/login\.html'\); return; \}/);
  assert.match(block, /couldn't confirm your session — reload to check/);
  assert.ok(!block.includes(".message"));
  assert.equal((block.match(/location\.replace/g) || []).length, 1);
});
console.log(`dashboard-getsession-shape-honesty: ${n}/${n} PASS`);
