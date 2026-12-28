// Run-routines partial reserve/settle (2026-12-28): hold pre-spend,
// settle actual, full-release on failure; solo behavior unchanged.
// Run: node supabase/functions/_tests/node/routines-reserve.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };
const src = read("supabase/functions/run-routines/index.ts");

await t("G1 reserve before provider spend, partial, reason routine", () => {
  assert.ok(src.indexOf("reserveCreditsWith") < src.indexOf("runWithOpenAIFailover({"));
  assert.match(src, /amount: ceiling, reason: "routine"/);
  assert.match(src, /\{ allowPartial: true \}\)/);
  assert.match(src, /providerCalls \* 3000 \/ 1000\) \* rates\.output/);
  assert.doesNotMatch(src, /chargeCreditsWith/);
});
await t("G1 insufficient -> skipped_no_credits path; RPC error fail-closed", () => {
  assert.match(src, /reservation\.insufficient\) \{\s+reservation = null;\s+balance = 0;/);
  assert.ok(src.indexOf("balance = 0") < src.indexOf('status: "skipped_no_credits"'));
  assert.match(src, /throw new Error\("Billing preflight failed: credit reserve unavailable"\)/);
});
await t("G1 settle actual on success, settled flag set", () => {
  assert.equal((src.match(/settleReservationWith\(supaAdmin, reservation/g) || []).length, 2);
  assert.match(src, /\}, cost\);\s+reservationSettled = true;/);
});
await t("G1 catch full-releases only when unsettled", () => {
  assert.match(src, /if \(reservation && !reservationSettled\)/);
  assert.match(src, /metadata: \{ routine_id: routine\.id, failed: true \},\s+\}, 0\)/);
});
console.log(`routines-reserve ${n}/${n} PASS`);
