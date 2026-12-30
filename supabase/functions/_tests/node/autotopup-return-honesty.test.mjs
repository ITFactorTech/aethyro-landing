// Auto-topup return-param honesty (2026-12-30): ?autotopup=success must
// not claim "now on" from the URL alone — enablement flips async in
// stripe-webhook and can lag/fail, and the param is forgeable. Both
// success and cancelled messages gate on the loaded profile state.
// Run: node supabase/functions/_tests/node/autotopup-return-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const src = readFileSync(new URL("app/dashboard.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("no unconditional success claim from return param", () => {
  assert.doesNotMatch(src, /if\(atParam === 'success'\) autoTopupMsg\('Card saved/);
  assert.doesNotMatch(src, /else if\(atParam === 'cancelled'\) autoTopupMsg\('Auto-topup setup cancelled — nothing was saved\.', 'err'\);/);
});
t("success + enabled keeps now-on claim", () => {
  assert.match(src, /else if\(autoProf\.auto_topup_enabled\) autoTopupMsg\('Card saved — auto-topup is now on\.', 'ok'\);/);
});
t("success + known off says not showing on yet, reload before re-setup", () => {
  assert.match(src, /auto-topup isn't showing as on yet — it may still be confirming\. Reload in a moment to check before setting up again\./);
});
t("success/cancelled + unknown profile says couldn't load", () => {
  assert.match(src, /if\(!autoProf\) autoTopupMsg\("Returned from Stripe setup, but auto-topup status couldn't load/);
  assert.match(src, /if\(!autoProf\) autoTopupMsg\("Auto-topup setup cancelled, but status couldn't load/);
});
t("cancelled + already enabled says existing auto-topup still on", () => {
  assert.match(src, /else if\(autoProf\.auto_topup_enabled\) autoTopupMsg\('Auto-topup setup cancelled — your existing auto-topup is still on\.', 'err'\);/);
});
t("cancelled + known off keeps nothing-was-saved", () => {
  assert.match(src, /else autoTopupMsg\('Auto-topup setup cancelled — nothing was saved\.', 'err'\);/);
});
console.log(`${n}/${n} PASS`);
