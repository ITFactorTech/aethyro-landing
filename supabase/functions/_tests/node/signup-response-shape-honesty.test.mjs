// Signup signUp-response shape honesty (2027-01-01 q30 0936): submit
// handler redirected on any truthy data.session and claimed "account
// created" on any truthy data.user, firing gtag sign_up before either
// shape was confirmed. Redirect requires confirmedSession; the created
// message and sign_up event require a confirmed session or user.
// Run: node supabase/functions/_tests/node/signup-response-shape-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const signup = readFileSync(new URL("app/signup.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };
const start = signup.indexOf("function confirmedSession(r){");
const end = signup.indexOf("\n  supabase.auth.getSession()", start);
assert.ok(start > 0 && end > start);
const { confirmedSession, confirmedUser } =
  new Function(signup.slice(start, end) + "\nreturn {confirmedSession, confirmedUser};")();
t("auth-js shapes confirm: session token, user id (email-confirm path)", () => {
  assert.equal(confirmedSession({ data: { session: { access_token: "tok" }, user: { id: "u1" } }, error: null }), true);
  assert.equal(confirmedUser({ data: { session: null, user: { id: "u1" } }, error: null }), true);
});
t("truthy-but-malformed session never redirects", () => {
  for (const s of ["tok", 1, true, {}, [], { access_token: "" }, { access_token: 42 }])
    assert.equal(confirmedSession({ data: { session: s }, error: null }), false);
});
t("truthy-but-malformed user never claims account created", () => {
  for (const u of ["u1", 1, true, {}, [], { id: "" }, { id: 42 }, { id: null }])
    assert.equal(confirmedUser({ data: { session: null, user: u }, error: null }), false);
});
t("error or malformed result confirms neither, no throw", () => {
  for (const r of [null, undefined, "ok", 200, [], {},
    { data: null, error: null }, { data: "x", error: null },
    { data: [], error: null }, { data: {}, error: null },
    { data: { session: { access_token: "tok" }, user: { id: "u1" } } },
    { data: { session: { access_token: "tok" }, user: { id: "u1" } }, error: { status: 500 } }]) {
    assert.equal(confirmedSession(r), false);
    assert.equal(confirmedUser(r), false);
  }
});
t("source: handler gates redirect/created/gtag, old truthy branches gone", () => {
  assert.ok(!signup.includes("if(r.data && r.data.session)"));
  assert.ok(!signup.includes("if(r.data && r.data.user)"));
  assert.ok(signup.includes("if(confirmedSession(r)){ location.href=nextUrl; return; }"));
  assert.ok(signup.includes("if(confirmedUser(r)){ show('Account created"));
  const gate = signup.indexOf("if(confirmedSession(r) || confirmedUser(r)){");
  const gtag = signup.indexOf("gtag('event','sign_up',{method:'email'", gate);
  assert.ok(gate > 0 && gtag > gate);
});
console.log(`${n}/5 signup-response-shape-honesty PASS`);
