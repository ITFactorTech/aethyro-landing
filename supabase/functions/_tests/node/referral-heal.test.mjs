// Referral grant self-heal (2026-12-28): deterministic charge_id + heal path.
// Run: node supabase/functions/_tests/node/referral-heal.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chargeCredits } from "../../_shared/billing.ts";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };

await t("G1 deterministic charge_id verbatim, not a column, 23505=already", async () => {
  const rows = [];
  const ok = await chargeCredits(async (r) => { rows.push(r); return { error: null }; },
    { user_id: "u", delta: 100, reason: "referral_bonus", charge_id: "referral:u:referee" });
  assert.deepEqual([ok.ok, ok.charge_id], [true, "referral:u:referee"]);
  assert.equal(rows[0].metadata.charge_id, "referral:u:referee");
  assert.equal("charge_id" in rows[0], false);
  const dup = await chargeCredits(async () => ({ error: { code: "23505" } }),
    { user_id: "u", delta: 100, reason: "referral_bonus", charge_id: "referral:u:referee" },
    { sleep: async () => {} });
  assert.deepEqual([dup.ok, dup.alreadyCharged, dup.attempts], [true, true, 1]);
});
await t("G1 random id still generated when none supplied", async () => {
  const r = await chargeCredits(async () => ({ error: null }),
    { user_id: "u", delta: -1, reason: "chat_usage" }, { newId: () => "rand1" });
  assert.equal(r.charge_id, "rand1");
});
await t("G2 wiring: no raw ledger insert, deterministic ids, heal before age", () => {
  const src = read("supabase/functions/redeem-referral/index.ts");
  assert.doesNotMatch(src, /from\("credit_ledger"\)\.insert/);
  assert.match(src, /charge_id: `referral:\$\{user\.id\}:referrer`/);
  assert.match(src, /charge_id: `referral:\$\{user\.id\}:referee`/);
  assert.ok(src.indexOf("existingEvent") < src.indexOf("MAX_AGE_HOURS * 3600"));
  assert.match(src, /grantBoth\(winner\.referrer_user_id\)/);
  assert.match(src, /credits_applied: healed/);
});
console.log(`referral-heal ${n}/${n} PASS`);
