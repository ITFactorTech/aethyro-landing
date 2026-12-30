// Feedback honesty (2026-12-29): a 503/non-JSON/network failure on
// the token check is our outage, not a dead link; an unconfirmed
// submit says unknown + how to check, raw fetch errors never shown.
// Run: node supabase/functions/_tests/node/feedback-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const fb = readFileSync(new URL("app/feedback.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("token check: only confirmed valid===false is invalid, rest retry", () => {
  assert.match(fb, /id="unavailable"/);
  assert.match(fb, /id="retryBtn"/);
  assert.match(fb, /retryBtn'\)\.addEventListener\('click', checkToken\)/);
  assert.match(fb, /if \(!res\.ok \|\| !res\.data \|\| typeof res\.data\.valid !== 'boolean'\) show\(unavailable\);/);
  assert.match(fb, /else if \(!res\.data\.valid\) show\(invalid\);/);
  assert.match(fb, /\.catch\(function\(\)\{ show\(unavailable\); \}\);/);
  assert.ok(!fb.includes(".catch(function(){ show(invalid); });"));
});
t("both fetches parse-fail to null, never throw raw SyntaxError", () => {
  assert.equal((fb.match(/r\.json\(\)\.catch\(function\(\)\{ return null; \}\)/g) || []).length, 2);
  assert.ok(!fb.includes("return r.json();"));
});
t("submit: confirmed error verbatim, unknown otherwise, no raw err", () => {
  assert.match(fb, /if \(res\.ok && res\.data && res\.data\.ok\) \{ show\(thanks\); return; \}/);
  assert.match(fb, /confirmed\.confirmed = true/);
  assert.match(fb, /err && err\.confirmed && err\.message/);
  assert.match(fb, /couldn't confirm whether that sent/);
  assert.match(fb, /Already got it/);
  assert.ok(!fb.includes("errEl.textContent = err.message"));
});
console.log(`feedback-honesty: ${n}/${n} PASS`);
