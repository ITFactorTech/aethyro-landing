// Reset update shape honesty (2027-01-01 q30 0406): reset.html
// confirmed "Password updated!" + redirected on !r.error alone;
// malformed no-error falsely confirmed, raw error.message shown.
// Vendored auth-js _updateUser success: {data:{user},error:null}.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const reset = readFileSync(new URL("app/reset.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };
const start = reset.indexOf("function updateResultState(r){");
const end = reset.indexOf("\n  if(form) form.addEventListener", start);
assert.ok(start > 0 && end > start);
const { updateResultState } =
  new Function(reset.slice(start, end) + "\nreturn {updateResultState};")();
t("auth-js success shape confirms updated", () => {
  assert.equal(updateResultState({ data: { user: { id: "u1" } }, error: null }), "updated");
});
t("null/string/array result is unknown, no throw", () => {
  for (const r of [null, undefined, "ok", 200, [{ error: null }]])
    assert.equal(updateResultState(r), "unknown");
});
t("no-error off-contract shapes never confirm", () => {
  for (const r of [{}, { data: null, error: null }, { data: {}, error: null },
    { data: { user: null }, error: null }, { data: { user: {} }, error: null },
    { data: { user: { id: "" } }, error: null },
    { data: { user: { id: 7 } }, error: null },
    { data: { user: { id: "u1" } } },
    { data: { user: { id: "u1" } }, error: undefined }])
    assert.equal(updateResultState(r), "unknown");
});
t("429 is rate; other coded HTTP errors are confirmed error", () => {
  assert.equal(updateResultState({ data: null, error: { status: 429 } }), "rate");
  assert.equal(updateResultState({ data: null, error: { status: 422 } }), "error");
  assert.equal(updateResultState({ data: null, error: { status: 500 } }), "error");
});
t("malformed error shapes are unknown", () => {
  for (const r of [{ data: null, error: "boom" }, { data: null, error: {} },
    { data: null, error: { status: 0 } }, { data: null, error: { status: "429" } },
    { data: null, error: { status: 200 } }, { data: null, error: { status: 429.5 } }])
    assert.equal(updateResultState(r), "unknown");
});
t("source: no raw error.message, redirect only after updated, unknown kept", () => {
  assert.ok(!reset.includes("r.error.message"));
  assert.match(reset, /could not confirm whether your password was updated/);
  assert.ok(reset.indexOf("state!=='updated'") < reset.indexOf("Password updated!"));
});
console.log(`reset-update-shape-honesty: ${n}/${n} PASS`);
