// Newsletter broadcast claim (2026-12-28): one broadcast per issue,
// claimed atomically pre-send; test sends unclaimed; partial failure
// keeps the claim so a retry cannot duplicate sent chunks.
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/newsletter-claim.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { broadcastClaimOutcome, broadcastFailureAction } from "../../_shared/broadcast-claim.ts";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };

await t("claim outcome: claimed / already / failed", () => {
  assert.equal(broadcastClaimOutcome([{ slug: "x" }], null), "claimed");
  assert.equal(broadcastClaimOutcome([], null), "already_broadcast");
  assert.equal(broadcastClaimOutcome(null, null), "already_broadcast");
  assert.equal(broadcastClaimOutcome([{ slug: "x" }], new Error("db")), "failed");
});
await t("failure action: release only when nothing sent", () => {
  assert.equal(broadcastFailureAction(0), "release");
  assert.equal(broadcastFailureAction(1), "keep");
  assert.equal(broadcastFailureAction(250), "keep");
});
const src = read("supabase/functions/send-newsletter/index.ts");
await t("atomic claim precedes Resend, test path unclaimed, 409/503", () => {
  const claimAt = src.indexOf(".update({ broadcast_claimed_at: claimTs })");
  assert.ok(claimAt > 0);
  assert.ok(src.indexOf("https://api.resend.com/emails/batch") > claimAt);
  assert.match(src, /if \(!testTo\) \{\n\s+claimTs = new Date\(\)\.toISOString\(\);/);
  assert.match(src, /\.eq\("slug", slug\)\.is\("broadcast_claimed_at", null\)/);
  assert.match(src, /already broadcast or in progress" \}, 409\)/);
  assert.match(src, /broadcast claim failed" \}, 503\)/);
});
await t("release only own claim and only on zero-sent failure", () => {
  assert.match(src, /\.update\(\{ broadcast_claimed_at: null \}\)\n\s+\.eq\("slug", slug\)\.eq\("broadcast_claimed_at", claimTs\)/);
  assert.match(src, /if \(action === "release"\) await releaseClaim\(\);/);
  assert.match(src, /claim retained, reconcile manually/);
});
await t("success stamps sent_at+recipients, shape unchanged", () => {
  assert.match(src, /broadcast_sent_at: new Date\(\)\.toISOString\(\), broadcast_recipients: recipients\.length/);
  assert.match(src, /return json\(\{ sent, recipients: recipients\.length, dropped, premium: issue\.is_premium \}\);/);
});
await t("migration adds claim columns, no backfill", () => {
  const mig = read("supabase/migrations/20261228000007_newsletter_broadcast_claim.sql");
  assert.match(mig, /ADD COLUMN IF NOT EXISTS broadcast_claimed_at timestamptz/);
  assert.match(mig, /ADD COLUMN IF NOT EXISTS broadcast_sent_at timestamptz/);
  assert.doesNotMatch(mig, /^\s*UPDATE /m);
});
console.log(`PASS ${n}/${n}`);
