// send-* email silent errors (2026-12-29): claim-release/seed/stamp
// writes checked + logged; winback drip lookup fails closed; outer
// catches log detail and return generic errors (shapes unchanged).
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/send-email-silent.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
const lc = read("supabase/functions/send-low-credit-email/index.ts");
const rr = read("supabase/functions/send-routine-result-email/index.ts");
const nl = read("supabase/functions/send-newsletter/index.ts");
const ob = read("supabase/functions/send-onboarding-email/index.ts");
const we = read("supabase/functions/send-welcome-email/index.ts");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("low-credit: claim release checked + logged", () => {
  assert.match(lc, /const \{ error: relErr \} = await supabase/);
  assert.match(lc, /console\.error\("low-credit claim release failed \(cooldown burned\)", relErr\.message\);/);
});
t("routine-result: claim release checked + logged", () => {
  assert.match(rr, /const \{ error: relErr \} = await supabase\.from\("user_routines"\)/);
  assert.match(rr, /console\.error\("routine-skip claim release failed \(cooldown burned\)", relErr\.message\);/);
});
t("newsletter: release checked + logged; catch logs, generic error", () => {
  assert.match(nl, /console\.error\("send-newsletter: broadcast claim release failed/);
  assert.match(nl, /console\.error\("send-newsletter: unhandled error \(claim retained if held\)", e\);/);
  assert.match(nl, /return json\(\{ error: "internal error" \}, 500\);/);
  assert.doesNotMatch(nl, /String\(\(e as Error\)\?\.message/);
});
t("onboarding: Resend failure logged; catch logs, generic error", () => {
  assert.match(ob, /console\.error\("send-onboarding-email: Resend error", data\);/);
  assert.match(ob, /console\.error\("send-onboarding-email: unhandled error", err\);/);
  assert.match(ob, /return reply\(CORS, 500, \{ error: "internal error" \}\);/);
  assert.doesNotMatch(ob, /\{ error: \(err as Error\)\.message \}/);
});
t("welcome: seed/stamp/release writes checked + logged", () => {
  assert.match(we, /console\.error\("send-welcome-email: drip row seed failed", seedErr\.message\);/);
  assert.match(we, /console\.error\("send-welcome-email: winback stamp failed \(cron will re-select\)", stampErr\.message\);/);
  assert.match(we, /console\.error\("send-welcome-email: drip claim release failed", relErr\.message\);/);
});
t("welcome winback: drip lookup error logs + 503, conv/later errors logged", () => {
  assert.match(we, /const \{ data: drip, error: dripErr \} = await supabase/);
  assert.match(we, /console\.error\("send-welcome-email: winback drip lookup failed, sending nothing", dripErr\.message\);/);
  assert.match(we, /console\.error\("send-welcome-email: winback conversation lookup failed", convErr\.message\);/);
  assert.match(we, /console\.error\("send-welcome-email: winback later-message lookup failed", laterErr\.message\);/);
});
t("welcome: outer catch generic, no raw String(err)", () => {
  assert.match(we, /JSON\.stringify\(\{ error: "internal error" \}\)/);
  assert.doesNotMatch(we, /error: String\(err\)/);
});
console.log(`${n}/${n} PASS`);
