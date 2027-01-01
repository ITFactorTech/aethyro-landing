// Magic-link shape honesty (2027-01-01 q30 0506): login.html
// confirmed "Magic link sent" + gtag on any result without r.error
// and showed raw r.error.message. auth-js signInWithOtp success:
// {data:{...},error:null}.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const login = readFileSync(new URL("app/login.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };
const start = login.indexOf("function magicResultState(r){");
const end = login.indexOf("\n  document.getElementById('magicBtn')", start);
assert.ok(start > 0 && end > start);
const { magicResultState } =
  new Function(login.slice(start, end) + "\nreturn {magicResultState};")();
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
t("no-account pattern keeps its state", () => {
  assert.equal(magicResultState({ data: null, error: { status: 422, message: "Signups not allowed for otp" } }), "no-account");
  assert.equal(magicResultState({ data: null, error: { status: 400, message: "User not found" } }), "no-account");
});
t("429 is rate; other coded errors confirmed; malformed unknown", () => {
  assert.equal(magicResultState({ data: null, error: { status: 429, message: "x" } }), "rate");
  assert.equal(magicResultState({ data: null, error: { status: 500, message: "x" } }), "error");
  for (const r of [{ data: null, error: "boom" }, { data: null, error: {} },
    { data: null, error: { status: 0, message: "fetch failed" } },
    { data: null, error: { status: "429" } }, { data: null, error: { status: 429.5 } }])
    assert.equal(magicResultState(r), "unknown");
});
t("source: magic path no raw message, gate precedes gtag/sent", () => {
  const magic = login.slice(login.indexOf("document.getElementById('magicBtn')"),
    login.indexOf("async function sha1Hex"));
  assert.ok(!magic.includes("r.error.message"));
  assert.match(magic, /could not confirm whether a magic link was sent/);
  assert.ok(magic.indexOf("state!=='sent'") < magic.indexOf("method:'magic_link'"));
  assert.ok(magic.indexOf("state!=='sent'") < magic.indexOf("Magic link sent"));
});
console.log(`magic-link-shape-honesty: ${n}/${n} PASS`);
