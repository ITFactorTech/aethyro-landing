// Auto-topup claim revalidation (2026-12-28): claim UPDATE re-checks
// enabled/customer/pm/pack snapshot, so a disable or card swap between
// profile read and claim stops the off-session charge; decline-disable
// only touches the exact config the attempt charged.
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/auto-topup-claim.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  AUTO_TOPUP_COOLDOWN_MS,
  autoTopupClaimOutcome,
  autoTopupCutoffIso,
} from "../../_shared/auto-topup-claim.ts";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };

await t("cooldown 1h, cutoff exactly 1h back", () => {
  assert.equal(AUTO_TOPUP_COOLDOWN_MS, 3_600_000);
  const now = Date.parse("2026-12-28T23:36:00.000Z");
  assert.equal(autoTopupCutoffIso(now), "2026-12-28T22:36:00.000Z");
});
await t("claim outcome: claimed / cooldown-or-changed / failed", () => {
  assert.equal(autoTopupClaimOutcome([{ id: "u" }], null), "claimed");
  assert.equal(autoTopupClaimOutcome([], null), "cooldown-or-changed");
  assert.equal(autoTopupClaimOutcome(null, null), "cooldown-or-changed");
  assert.equal(autoTopupClaimOutcome([{ id: "u" }], new Error("db")), "failed");
});
const src = read("supabase/functions/auto-topup-charge/index.ts");
await t("claim revalidates snapshot, before any Stripe charge", () => {
  const claimAt = src.indexOf(".update({ auto_topup_last_attempt_at: claimAt.toISOString() })");
  const chargeAt = src.indexOf("stripe.paymentIntents.create");
  assert.ok(claimAt > 0 && chargeAt > claimAt);
  const claim = src.slice(claimAt, chargeAt);
  for (const eq of [
    '.eq("id", userId)',
    '.eq("auto_topup_enabled", true)',
    '.eq("stripe_customer_id", profile.stripe_customer_id)',
    '.eq("stripe_payment_method_id", profile.stripe_payment_method_id)',
    '.eq("auto_topup_pack", profile.auto_topup_pack)',
  ]) assert.ok(claim.includes(eq), eq);
  assert.match(claim, /\.or\(`auto_topup_last_attempt_at\.is\.null,auto_topup_last_attempt_at\.lt\.\$\{cutoffIso\}`\)/);
  assert.match(src, /claimOutcome === "failed"[\s\S]{0,200}status: 503/);
  assert.match(src, /claimOutcome !== "claimed"[\s\S]{0,120}skipped: claimOutcome/);
});
await t("decline-disable guarded to own attempt/config, never unconditional", () => {
  assert.equal((src.match(/update\(\{ auto_topup_enabled: false \}\)/g) || []).length, 1);
  const dis = src.slice(src.indexOf("update({ auto_topup_enabled: false })"));
  for (const eq of [
    '.eq("id", userId)',
    '.eq("auto_topup_enabled", true)',
    '.eq("stripe_payment_method_id", profile.stripe_payment_method_id)',
    '.eq("auto_topup_last_attempt_at", claimAt.toISOString())',
  ]) assert.ok(dis.includes(eq), eq);
});
await t("charge path otherwise unchanged: cap fail-closed, idempotency, ledger", () => {
  assert.match(src, /monthly spend lookup failed[\s\S]{0,80}status: 503/);
  assert.match(src, /idempotencyKey: `autotopup:\$\{userId\}:\$\{claimAt\.toISOString\(\)\}`/);
  assert.match(src, /from\("credit_ledger"\)\.insert/);
  assert.match(src, /X-Internal-Key/);
});
console.log(`PASS ${n}/${n}`);
