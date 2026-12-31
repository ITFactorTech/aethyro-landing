// Dashboard confirmed-error honesty (2026-12-31 q30 1036): the four
// confirmed-error branches (auto-topup off, spend-cap save/remove,
// API-key revoke) only show a non-empty string error.message; malformed
// shapes show "unknown error", never coerced "undefined"/
// "[object Object]"/"42". Valid message byte-identical.
// Run: node supabase/functions/_tests/node/dashboard-confirmed-error-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const dash = readFileSync(new URL("app/dashboard.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("helper present; all 4 sites routed; raw concatenation gone", () => {
  assert.ok(dash.includes(
    "return (error && typeof error.message === 'string' && error.message) ? error.message : 'unknown error';"));
  for (const prefix of ["'Could not turn off auto-topup: '+confirmedErrText(r.error)",
                        "'Could not save cap: '+confirmedErrText(r.error)",
                        "'Could not remove cap: '+confirmedErrText(r.error)",
                        "'Could not revoke: '+confirmedErrText(r.error)"]) {
    assert.ok(dash.includes(prefix), prefix);
  }
  assert.ok(!dash.includes("+r.error.message"), "raw concatenation gone");
});

t("helper re-executed: valid exact, malformed -> unknown error", () => {
  const m = dash.match(/function confirmedErrText\(error\)\{[\s\S]*?\n      \}/);
  assert.ok(m, "helper present");
  const confirmedErrText = eval(`(${m[0]})`);
  assert.equal(confirmedErrText({ message: "permission denied" }), "permission denied");
  assert.equal(confirmedErrText(new Error("boom")), "boom");
  const bad = [null, undefined, {}, { message: undefined }, { message: {} },
               { message: 42 }, { message: true }, { message: [] }, { message: "" }];
  for (const e of bad) {
    assert.equal(confirmedErrText(e), "unknown error", JSON.stringify(e));
  }
});

console.log(`dashboard-confirmed-error-honesty: ${n}/${n} PASS`);
