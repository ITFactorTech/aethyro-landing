// Signup password shape honesty (2027-01-01 q30 0736): signup.html
// password submit fired gtag sign_up/begin_checkout unconditionally,
// redirected on any truthy data.session, claimed "Account created" on
// any truthy data.user, and showed raw authMsg(r.error) otherwise.
// auth-js signUp success: {data:{user:{id},session:{access_token}|null},
// error:null}.
// Run: node supabase/functions/_tests/node/signup-password-shape-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const signup = readFileSync(new URL("app/signup.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };
const start = signup.indexOf("function signupResultState(r){");
const end = signup.indexOf("\n  form.addEventListener('submit'", start);
assert.ok(start > 0 && end > start);
const { signupResultState } =
  new Function(signup.slice(start, end) + "\nreturn {signupResultState};")();
t("auth-js session shape confirms signed-in creation", () => {
  assert.equal(signupResultState({ data: { user: { id: "u1" }, session: { access_token: "tok" } }, error: null }), "session");
});
t("auth-js user + null session confirms confirm-email creation", () => {
  assert.equal(signupResultState({ data: { user: { id: "u1" }, session: null }, error: null }), "confirm");
});
t("null/string/array result is unknown, no throw", () => {
  for (const r of [null, undefined, "ok", 200, [{ error: null }]])
    assert.equal(signupResultState(r), "unknown");
});
t("malformed success shape never confirms creation", () => {
  for (const r of [{}, { data: null, error: null }, { data: "x", error: null },
    { data: [], error: null }, { data: {}, error: null },
    { data: { user: "u1", session: null }, error: null },
    { data: { user: {}, session: null }, error: null },
    { data: { user: { id: "" }, session: null }, error: null },
    { data: { user: null, session: null }, error: null },
    { data: { user: { id: "u1" } }, error: null }])
    assert.equal(signupResultState(r), "unknown");
});
t("truthy-but-malformed session never redirects, even with valid user", () => {
  for (const s of ["tok", 1, {}, { access_token: "" }, { access_token: 42 }, []])
    assert.equal(signupResultState({ data: { user: { id: "u1" }, session: s }, error: null }), "unknown");
});
t("hook/rate/coded errors confirmed; malformed error unknown", () => {
  assert.equal(signupResultState({ data: null, error: { status: 500, message: "Invalid payload sent to hook" } }), "hook");
  assert.equal(signupResultState({ data: null, error: { status: 429, message: "x" } }), "rate");
  assert.equal(signupResultState({ data: null, error: { status: 422, message: "x" } }), "error");
  for (const r of [{ data: null, error: "boom" }, { data: null, error: {} },
    { data: null, error: { status: 0, message: "fetch failed" } },
    { data: null, error: { status: "429" } }, { data: null, error: { status: 429.5 } }])
    assert.equal(signupResultState(r), "unknown");
});
t("source: no authMsg anywhere, gate precedes gtag/redirect/created", () => {
  assert.ok(!signup.includes("authMsg"));
  const submit = signup.slice(signup.indexOf("form.addEventListener('submit'"));
  assert.ok(!submit.includes("r.error"));
  assert.ok(!submit.includes("r.data"));
  assert.match(submit, /could not confirm whether your account was created/);
  assert.match(submit, /confirm you're human/);
  const gate = submit.indexOf("state!=='session'");
  assert.ok(gate > 0 && gate < submit.indexOf("method:'email'"));
  assert.ok(gate < submit.indexOf("location.href=nextUrl"));
  assert.ok(gate < submit.indexOf("Account created"));
});
console.log(`signup-password-shape-honesty: ${n}/${n} PASS`);
