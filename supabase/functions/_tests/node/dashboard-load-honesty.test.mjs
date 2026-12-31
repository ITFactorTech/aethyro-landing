// Dashboard initial-load honesty (2026-12-29): an errored query is
// unknown, never a confirmed 0 / empty / off / no-cap state, and one
// thrown query must not fail the whole dashboard.
// Run: node supabase/functions/_tests/node/dashboard-load-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const d = readFileSync(new URL("app/dashboard.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("load uses allSettled; rejected maps to error shape", () => {
  assert.match(d, /await Promise\.allSettled\(\[/);
  assert.match(d, /r\.status === 'fulfilled' \? r\.value : \{ data: null, count: null, error: r\.reason \}/);
  assert.ok(!d.includes("await Promise.all(["));
});
t("balance unknown never renders 0/no-credits", () => {
  assert.match(d, /var balanceKnown = !balRes\.error && balRes\.data != null/);
  const unknown = d.indexOf("couldn't load balance");
  assert.ok(unknown !== -1 && unknown < d.indexOf("no credits · top up below"));
  assert.ok(!d.includes("var balance = (balRes.data != null) ? Number(balRes.data) : 0;"));
});
t("profile unknown: no auto-topup setup or cap controls rendered", () => {
  assert.match(d, /function renderAutoTopup\(\)\{[\s\S]*?if\(!autoProf\)\{[\s\S]*?Could not load auto-topup status[\s\S]*?return;\s*\}/);
  assert.match(d, /function renderSpendCap\(\)\{[\s\S]*?if\(!autoProf\)\{[\s\S]*?Could not load spend-cap status[\s\S]*?return;\s*\}/);
});
t("stats/history/referral/model-mix errors are not false zeros", () => {
  assert.match(d, /var convCountKnown = statCount\(convRes\);/); // 0236: gated, malformed unknown not false total
  assert.match(d, /lastMsgRes\.error \? "couldn't load activity" : 'No messages yet'/);
  assert.match(d, /Could not load credit history/);
  assert.match(d, /var refCountKnown = statCount\(refEventsRes\);/); // 0236 gated
  assert.match(d, /Could not load model mix/);
  assert.ok(!d.includes("var refCount   = (refEventsRes && refEventsRes.count != null) ? refEventsRes.count : 0;"));
});
console.log(`dashboard-load-honesty: ${n}/${n} PASS`);
