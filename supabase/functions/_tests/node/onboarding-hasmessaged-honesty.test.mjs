// Onboarding hasMessaged honesty (2026-12-30 q30): activity check is a
// single messages->conversations!inner existence query, not a limit(50)
// conversation scan whose arbitrary first 50 could hide the user's only
// user-role message and mail them as if they had never messaged.
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/onboarding-hasmessaged-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };
const src = read("supabase/functions/send-onboarding-email/index.ts");

await t("no truncated conversation scan remains", () => {
  assert.ok(!src.includes(".limit(50)"), "limit(50) scan still present");
  assert.ok(!src.includes('.in("conversation_id"'), "IN-list scan still present");
  assert.ok(!src.includes("conversation lookup failed"));
});
await t("existence query via inner join, user+role filtered, limit 1", () => {
  assert.match(src, /from\("messages"\)\.select\("id,conversations!inner\(user_id\)"\)\s*\n\s*\.eq\("conversations\.user_id", uid\)\.eq\("role", "user"\)\.limit\(1\)/);
});
await t("message lookup error fails closed: release claim + 503", () => {
  assert.match(src, /if \(msgErr\) \{\n\s+console\.error\("send-onboarding-email: message lookup failed", msgErr\.message\);\n\s+await releaseClaim\(\);\n\s+return reply\(CORS, 503, \{ error: "lookup failed" \}\);/);
});
await t("hasMessaged derived from existence rows, feeds ctx", () => {
  assert.match(src, /const hasMessaged = !!\(msg && msg\.length\);/);
  assert.match(src, /balance, hasMessaged, purchased:/);
});
await t("balance/purchase/claim paths unchanged", () => {
  assert.match(src, /rpc\("get_credit_balance", \{ p_user_id: uid \}\)/);
  assert.match(src, /from\("credit_ledger"\)\.select\("id"\)\.eq\("user_id", uid\)\.eq\("reason", "purchase"\)\.limit\(1\)/);
  assert.ok(src.indexOf("claimOutcome(claimed, claimErr)") < src.indexOf("conversations!inner"));
});
console.log(`PASS ${n}/${n}`);
