// Auto-topup-charge + buy-credits silent errors (2026-12-29): profile
// lookup failure logs + 503 (was silent 200), decline/terminal-PI
// disable write error checked, non-succeeded PI logged and terminal
// off-session statuses disable, funnel insert {error} checked.
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/autotopup-buycredits-silent.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const at = readFileSync(new URL("supabase/functions/auto-topup-charge/index.ts", root), "utf8");
const bc = readFileSync(new URL("supabase/functions/buy-credits/index.ts", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("profile lookup failure logs + 503, no silent 200 skip", () => {
  assert.match(at, /console\.error\("auto-topup-charge: profile lookup failed, not charging"/);
  assert.match(at, /\{ skipped: "profile lookup failed" \}\), \{ status: 503 \}/);
});
t("guarded disable helper checks its write error", () => {
  assert.match(at, /const disableThisConfig = async \(why: string\) => \{/);
  assert.match(at, /const \{ error: disErr \} = await supabase\.from\("profiles"\)\.update\(\{ auto_topup_enabled: false \}\)/);
  assert.match(at, /DISABLE WRITE FAILED after \$\{why\}/);
  // guard pins unchanged: enabled + same PM + this claim timestamp
  assert.match(at, /\.eq\("stripe_payment_method_id", profile\.stripe_payment_method_id\)\s+\.eq\("auto_topup_last_attempt_at", claimAt\.toISOString\(\)\)/);
});
t("non-succeeded PI logged; terminal statuses disable, processing does not", () => {
  assert.match(at, /console\.error\("auto-topup-charge: PaymentIntent not succeeded"/);
  assert.match(at, /if \(pi\.status === "requires_action" \|\| pi\.status === "requires_payment_method"\)\s+await disableThisConfig/);
});
t("decline path uses helper, no unchecked disable update remains", () => {
  assert.match(at, /await disableThisConfig\("decline"\);/);
  assert.equal((at.match(/update\(\{ auto_topup_enabled: false \}\)/g) || []).length, 1);
});
t("buy-credits funnel insert error checked, still best-effort", () => {
  assert.match(bc, /const \{ error \} = await supabase\.from\("purchase_funnel_events"\)\.insert\(/);
  assert.match(bc, /if \(error\) console\.error\("buy-credits: funnel log insert failed", error\.message\);/);
});
console.log(`${n}/${n} PASS`);
