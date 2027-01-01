// Login sign-in shape honesty (2027-01-01 q30 0436): login.html
// confirmed sign-in (gtag + redirect) on any truthy r.data.session
// and showed raw r.error.message. Vendored auth-js
// signInWithPassword success: {data:{user,session},error:null}.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const login = readFileSync(new URL("app/login.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };
const start = login.indexOf("function signInResultState(r){");
const end = login.indexOf("\n  form.addEventListener", start);
assert.ok(start > 0 && end > start);
const { signInResultState } =
  new Function(login.slice(start, end) + "\nreturn {signInResultState};")();
const ok = { data: { session: { access_token: "tok" }, user: { id: "u1" } }, error: null };
t("auth-js success shape confirms signed-in", () => {
  assert.equal(signInResultState(ok), "signed-in");
});
t("null/string/array result is unknown, no throw", () => {
  for (const r of [null, undefined, "ok", 200, [{ error: null }]])
    assert.equal(signInResultState(r), "unknown");
});
t("truthy-but-malformed session/user never confirms", () => {
  for (const r of [{}, { data: null, error: null }, { data: {}, error: null },
    { data: { session: "tok", user: { id: "u1" } }, error: null },
    { data: { session: {}, user: { id: "u1" } }, error: null },
    { data: { session: { access_token: "" }, user: { id: "u1" } }, error: null },
    { data: { session: { access_token: 7 }, user: { id: "u1" } }, error: null },
    { data: { session: { access_token: "tok" } }, error: null },
    { data: { session: { access_token: "tok" }, user: {} }, error: null },
    { data: { session: { access_token: "tok" }, user: { id: "" } }, error: null },
    { data: ok.data }, { data: ok.data, error: undefined }])
    assert.equal(signInResultState(r), "unknown");
});
t("429 is rate; other coded HTTP errors are confirmed error", () => {
  assert.equal(signInResultState({ data: null, error: { status: 429 } }), "rate");
  assert.equal(signInResultState({ data: null, error: { status: 400 } }), "error");
  assert.equal(signInResultState({ data: null, error: { status: 500 } }), "error");
});
t("malformed error shapes are unknown", () => {
  for (const r of [{ data: null, error: "boom" }, { data: null, error: {} },
    { data: null, error: { status: 0 } }, { data: null, error: { status: "429" } },
    { data: null, error: { status: 200 } }, { data: null, error: { status: 429.5 } }])
    assert.equal(signInResultState(r), "unknown");
});
t("source: submit path has no raw message, gate precedes gtag/redirect", () => {
  const submit = login.slice(login.indexOf("form.addEventListener('submit'"));
  assert.ok(!submit.includes("r.error.message"));
  assert.match(login, /could not confirm that you are signed in/);
  assert.ok(login.indexOf("state!=='signed-in'") < login.indexOf("gtag('event','login',{method:'email'"));
});
console.log(`login-signin-shape-honesty: ${n}/${n} PASS`);
