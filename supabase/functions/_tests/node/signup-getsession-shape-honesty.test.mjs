// Signup getSession shape honesty (2027-01-01 q30 0906): signup.html
// top-of-page check redirected to nextUrl on any truthy data.session,
// ignoring r.error. Only error===null + session object with a non-empty
// string access_token proves signed-in.
// Run: node supabase/functions/_tests/node/signup-getsession-shape-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const signup = readFileSync(new URL("app/signup.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };
const start = signup.indexOf("function confirmedSession(r){");
const end = signup.indexOf("\n  supabase.auth.getSession()", start);
assert.ok(start > 0 && end > start);
const { confirmedSession } =
  new Function(signup.slice(start, end) + "\nreturn {confirmedSession};")();
t("auth-js session shape confirms signed-in", () => {
  assert.equal(confirmedSession({ data: { session: { access_token: "tok" } }, error: null }), true);
});
t("signed-out shape (session null) does not redirect", () => {
  assert.equal(confirmedSession({ data: { session: null }, error: null }), false);
});
t("truthy-but-malformed session never redirects", () => {
  for (const s of ["tok", 1, true, {}, [], { access_token: "" },
    { access_token: 42 }, { access_token: null }])
    assert.equal(confirmedSession({ data: { session: s }, error: null }), false);
});
t("error or malformed result never redirects, no throw", () => {
  for (const r of [null, undefined, "ok", 200, [], {},
    { data: null, error: null }, { data: "x", error: null },
    { data: [], error: null }, { data: {}, error: null },
    { data: { session: { access_token: "tok" } } },
    { data: { session: { access_token: "tok" } }, error: { status: 500 } },
    { data: { session: { access_token: "tok" } }, error: "boom" }])
    assert.equal(confirmedSession(r), false);
});
t("source: helper gates redirect, old truthy line gone, catch unchanged", () => {
  // signUp-response check (~line 238) still uses truthy session: out of scope, named residual.
  assert.ok(!signup.includes("getSession().then(function(r){ if(r.data && r.data.session)"));
  assert.ok(signup.includes(
    "supabase.auth.getSession().then(function(r){ if(confirmedSession(r)) location.href=nextUrl; }).catch(function(){});"));
});
console.log(`${n}/5 signup-getsession-shape-honesty PASS`);
