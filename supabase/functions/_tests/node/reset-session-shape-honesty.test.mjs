// Reset session shape honesty (2027-01-01 q30 1036): reset.html showed
// the password form on any truthy data.session from getSession (error
// ignored) or exchangeCodeForSession. Only error===null + session object
// with a non-empty string access_token proves a recovery session.
// Run: node supabase/functions/_tests/node/reset-session-shape-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const reset = readFileSync(new URL("app/reset.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };
const start = reset.indexOf("function confirmedSession(r){");
const end = reset.indexOf("\n  function showForm(){", start);
assert.ok(start > 0 && end > start);
const { confirmedSession } =
  new Function(reset.slice(start, end) + "\nreturn {confirmedSession};")();
t("auth-js session shape confirms", () => {
  assert.equal(confirmedSession({ data: { session: { access_token: "tok" } }, error: null }), true);
});
t("no-session shape does not confirm", () => {
  assert.equal(confirmedSession({ data: { session: null }, error: null }), false);
});
t("truthy-but-malformed session never confirms", () => {
  for (const s of ["tok", 1, true, {}, [], { access_token: "" },
    { access_token: 42 }, { access_token: null }])
    assert.equal(confirmedSession({ data: { session: s }, error: null }), false);
});
t("error or malformed result never confirms, no throw", () => {
  for (const r of [null, undefined, "ok", 200, [], {},
    { data: null, error: null }, { data: "x", error: null },
    { data: [], error: null }, { data: {}, error: null },
    { data: { session: { access_token: "tok" } } },
    { data: { session: { access_token: "tok" } }, error: { status: 500 } },
    { data: { session: { access_token: "tok" } }, error: "boom" }])
    assert.equal(confirmedSession(r), false);
});
t("source: both branches gated, old truthy lines gone", () => {
  assert.ok(!reset.includes("if(r.data && r.data.session)"));
  assert.ok(!reset.includes("if(!r2.error && r2.data && r2.data.session)"));
  assert.ok(reset.includes("if(confirmedSession(r)){ showForm(); return; }"));
  assert.ok(reset.includes("if(confirmedSession(r2)){ showForm(); return; }"));
});
console.log(`${n}/5 reset-session-shape-honesty PASS`);
