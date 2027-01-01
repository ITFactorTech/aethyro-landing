// Signup magic-link shape honesty (2027-01-01 q30 0706): signup.html
// claimed "Magic link sent" + gtag sign_up on any result without
// r.error and showed raw authMsg(r.error) otherwise. auth-js
// signInWithOtp email success: {data:{user:null,session:null},error:null}.
// Run: node supabase/functions/_tests/node/signup-magic-shape-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const signup = readFileSync(new URL("app/signup.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };
const start = signup.indexOf("function magicResultState(r){");
const end = signup.indexOf("\n  document.getElementById('magicBtn')", start);
assert.ok(start > 0 && end > start);
const { magicResultState } =
  new Function(signup.slice(start, end) + "\nreturn {magicResultState};")();
t("auth-js success shape confirms sent", () => {
  assert.equal(magicResultState({ data: { user: null, session: null }, error: null }), "sent");
  assert.equal(magicResultState({ data: {}, error: null }), "sent");
});
t("null/string/array result is unknown, no throw", () => {
  for (const r of [null, undefined, "ok", 200, [{ error: null }]])
    assert.equal(magicResultState(r), "unknown");
});
t("malformed success shape never confirms sent", () => {
  for (const r of [{}, { data: null, error: null }, { data: "sent", error: null },
    { data: [], error: null }, { data: {} }, { data: {}, error: undefined }])
    assert.equal(magicResultState(r), "unknown");
});
t("hook refusal keeps its state (human-check copy, no raw message)", () => {
  assert.equal(magicResultState({ data: null, error: { status: 500, message: "Invalid payload sent to hook" } }), "hook");
  assert.equal(magicResultState({ data: null, error: { message: "hook failed" } }), "hook");
});
t("429 is rate; other coded errors confirmed; malformed unknown", () => {
  assert.equal(magicResultState({ data: null, error: { status: 429, message: "x" } }), "rate");
  assert.equal(magicResultState({ data: null, error: { status: 422, message: "x" } }), "error");
  assert.equal(magicResultState({ data: null, error: { status: 500, message: "x" } }), "error");
  for (const r of [{ data: null, error: "boom" }, { data: null, error: {} },
    { data: null, error: { status: 0, message: "fetch failed" } },
    { data: null, error: { status: "429" } }, { data: null, error: { status: 429.5 } }])
    assert.equal(magicResultState(r), "unknown");
});
t("source: magic path no authMsg/raw, gate precedes gtag/sent", () => {
  const magic = signup.slice(signup.indexOf("document.getElementById('magicBtn')"),
    signup.indexOf("async function sha1Hex"));
  assert.ok(!magic.includes("authMsg"));
  assert.ok(!magic.includes("r.error"));
  assert.match(magic, /could not confirm whether a magic link was sent/);
  assert.match(magic, /confirm you're human/);
  assert.ok(magic.indexOf("state!=='sent'") < magic.indexOf("method:'magic_link'"));
  assert.ok(magic.indexOf("state!=='sent'") < magic.indexOf("Magic link sent"));
});
console.log(`signup-magic-shape-honesty: ${n}/${n} PASS`);
