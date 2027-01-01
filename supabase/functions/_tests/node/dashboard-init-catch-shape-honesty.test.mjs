// Dashboard init outer-catch honesty (2027-01-01 q30 1406):
// the init catch passed raw err.message to fail() when it was a
// non-empty string. A thrown library/network/internal error's message
// is not a confirmed server reason; verbatim display leaks internals
// and misstates cause. The catch must show fixed generic copy only,
// matching the login/signup/dashboard session gates.
// Run: node supabase/functions/_tests/node/dashboard-init-catch-shape-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const dash = readFileSync(new URL("app/dashboard.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

const catchStart = dash.lastIndexOf("}catch(err){");
assert.ok(catchStart > 0);
const catchBlock = dash.slice(catchStart, dash.indexOf("})();", catchStart));

t("outer catch shows fixed generic copy", () => {
  assert.match(catchBlock, /fail\("couldn't load your dashboard"\);/);
});
t("outer catch never reads err.message", () => {
  assert.ok(!catchBlock.includes(".message"));
  assert.ok(!dash.includes("err.message"));
});
t("old raw-message catch line is gone", () => {
  assert.ok(!dash.includes("fail((err && typeof err.message"));
});
t("fail() escaping retained for any message it renders", () => {
  const failStart = dash.indexOf("function fail(m){");
  const failBlock = dash.slice(failStart, dash.indexOf("setTimeout", failStart));
  assert.match(failBlock, /replace\(\/&\/g,'&amp;'\)/);
  assert.match(failBlock, /reload to retry/);
});
t("session gate generic copy unchanged (prior arm intact)", () => {
  assert.ok(dash.includes("couldn't confirm your session — reload to check"));
});
console.log(`dashboard-init-catch-shape-honesty: ${n}/${n} PASS`);
