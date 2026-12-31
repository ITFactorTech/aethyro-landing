// Onboarding claim (2026-12-28): dispatch consumed atomically pre-send,
// so the 24h cron window cannot be re-triggered by any caller.
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/onboarding-claim.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };
const src = read("supabase/functions/send-onboarding-email/index.ts");
await t("lookup only finds unclaimed dispatches", () => {
  assert.match(src, /\.select\("id, first_name"\)/);
  assert.match(src, /\.is\("claimed_at", null\)\n\s+\.order\("sent_at"/);
});
await t("atomic claim precedes balance check and Resend send", () => {
  const claimAt = src.indexOf('.update({ claimed_at: claimTs })');
  assert.ok(claimAt > 0);
  assert.ok(src.indexOf('rpc("get_credit_balance"') > claimAt);
  assert.ok(src.indexOf("https://api.resend.com/emails") > claimAt);
  assert.match(src, /\.eq\("id", row\.id\)\.is\("claimed_at", null\)/);
  assert.match(src, /claimOutcome\(claimed, claimErr\)/);
  assert.match(src, /already_sent"\) return skip\(CORS, "already_claimed"\)/);
});
await t("release only own claim, on failure paths, not on skip/success", () => {
  assert.match(src, /\.update\(\{ claimed_at: null \}\)\n\s+\.eq\("id", row\.id\)\.eq\("claimed_at", claimTs\)/);
  // 3 lookup failures (balance/message/purchase; conv+msg merged into one
  // existence query 2026-12-30) + Resend failure release.
  assert.equal((src.match(/await releaseClaim\(\)/g) || []).length, 4);
  const decideAt = src.indexOf("if (!verdict.send)");
  assert.doesNotMatch(src.slice(decideAt, decideAt + 120), /releaseClaim/);
});
await t("migration adds column and backfills old dispatches", () => {
  const mig = read("supabase/migrations/20261228000006_scheduled_emails_claimed_at.sql");
  assert.match(mig, /ADD COLUMN IF NOT EXISTS claimed_at timestamptz/);
  assert.match(mig, /SET claimed_at = sent_at/);
  assert.match(mig, /sent_at < now\(\) - interval '10 minutes'/);
});
console.log(`PASS ${n}/${n}`);
