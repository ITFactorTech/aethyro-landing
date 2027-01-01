// Forgot reset shape honesty (2027-01-01 q30 0336):
// forgot.html confirmed "reset link is on its way" on !r.error
// alone; a malformed no-error result falsely confirmed, and a
// malformed/real error showed raw r.error.message verbatim.
// Vendored auth-js returns {data,error}: success data is the
// parsed JSON object, AuthApiError carries an integer HTTP
// status, retryable fetch errors carry status 0 (unknown).
// Run: node supabase/functions/_tests/node/forgot-reset-shape-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const forgot = readFileSync(new URL("app/forgot.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

const start = forgot.indexOf("function resetResultState(r){");
const end = forgot.indexOf("\n  form.addEventListener", start);
assert.ok(start > 0 && end > start);
const { resetResultState } =
  new Function(forgot.slice(start, end) + "\nreturn {resetResultState};")();

t("auth-js success shape confirms sent", () => {
  assert.equal(resetResultState({ data: {}, error: null }), "sent");
});
t("null/string/array result is unknown, no throw", () => {
  for (const r of [null, undefined, "ok", 200, [{ error: null }]])
    assert.equal(resetResultState(r), "unknown");
});
t("no-error off-contract shapes never confirm", () => {
  assert.equal(resetResultState({}), "unknown");
  assert.equal(resetResultState({ data: null, error: null }), "unknown");
  assert.equal(resetResultState({ data: [], error: null }), "unknown");
  assert.equal(resetResultState({ data: "ok", error: null }), "unknown");
  assert.equal(resetResultState({ data: {} }), "unknown");
  assert.equal(resetResultState({ data: {}, error: undefined }), "unknown");
});
t("429 is rate; other coded HTTP errors are confirmed error", () => {
  assert.equal(resetResultState({ data: null, error: { status: 429, message: "x" } }), "rate");
  assert.equal(resetResultState({ data: null, error: { status: 400, message: "x" } }), "error");
  assert.equal(resetResultState({ data: null, error: { status: 500, message: "x" } }), "error");
});
t("malformed error shapes are unknown, not confirmed error", () => {
  for (const r of [
    { data: null, error: "boom" },
    { data: null, error: {} },
    { data: null, error: { status: 0, message: "fetch failed" } },
    { data: null, error: { status: "429" } },
    { data: null, error: { status: 200 } },
    { data: {}, error: { status: 429.5 } },
  ]) assert.equal(resetResultState(r), "unknown");
});
t("source: no raw error.message, conditional copy kept, unknown kept", () => {
  assert.ok(!forgot.includes("r.error.message"));
  assert.match(forgot, /If an account exists for that email, a password reset link is on its way/);
  assert.match(forgot, /could not confirm whether a reset email was sent/);
  assert.match(forgot, /resetPasswordForEmail\(email, \{ redirectTo: resetUrl \}\)/);
});
console.log(`forgot-reset-shape-honesty: ${n}/${n} PASS`);
