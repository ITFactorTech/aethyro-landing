// Testimonial request claim (2026-12-28): failed send no longer burns
// the once-ever ask; duplicate invoke cannot double-send.
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/testimonial-claim.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  TESTIMONIAL_CLAIM_LEASE_MS,
  testimonialClaimCutoffIso,
  testimonialClaimOutcome,
} from "../../_shared/testimonial-claim.ts";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };

await t("lease is 10min, cutoff exactly that far back", () => {
  assert.equal(TESTIMONIAL_CLAIM_LEASE_MS, 600_000);
  const now = Date.parse("2026-12-28T22:36:00.000Z");
  assert.equal(testimonialClaimCutoffIso(now), "2026-12-28T22:26:00.000Z");
});
await t("claim outcome: claimed / already / failed", () => {
  assert.equal(testimonialClaimOutcome([{ id: "r" }], null), "claimed");
  assert.equal(testimonialClaimOutcome([], null), "already");
  assert.equal(testimonialClaimOutcome(null, null), "already");
  assert.equal(testimonialClaimOutcome([{ id: "r" }], new Error("db")), "failed");
});
const src = read("supabase/functions/send-testimonial-request/index.ts");
await t("recipient before claim, claim before Resend, scoped user+token+pending+unsent", () => {
  const userAt = src.indexOf("getUserById(user_id)");
  const claimAt = src.indexOf(".update({ email_claimed_at: claimTs })");
  const resendAt = src.indexOf("https://api.resend.com/emails");
  assert.ok(userAt > 0 && claimAt > userAt && resendAt > claimAt);
  assert.match(src, /\.eq\("user_id", user_id\)\n\s+\.eq\("token", token\)\n\s+\.eq\("status", "pending"\)/);
  assert.match(src, /\.is\("submitted_at", null\)\n\s+\.is\("email_sent_at", null\)/);
  assert.match(src, /\.or\(`email_claimed_at\.is\.null,email_claimed_at\.lt\.\$\{testimonialClaimCutoffIso\(Date\.now\(\)\)\}`\)/);
});
await t("fail-closed claim, idempotent skip, release only own lease on explicit failure", () => {
  assert.match(src, /error: "claim failed" \}\), \{ status: 503 \}/);
  assert.match(src, /\{ sent: false, skipped: "already_claimed_or_sent" \}/);
  assert.match(src, /\.update\(\{ email_claimed_at: null \}\)[\s\S]*?\.eq\("email_claimed_at", claimTs\)/);
  assert.match(src, /send outcome unknown, claim kept" \}\), \{ status: 502 \}/);
  assert.match(src, /\.update\(\{ email_sent_at: new Date\(\)\.toISOString\(\) \}\)[\s\S]*?\.eq\("email_claimed_at", claimTs\)/);
});
await t("migration: columns, conservative backfill, retry re-offer, grants kept", () => {
  const mig = read("supabase/migrations/20261228000009_testimonial_request_claim.sql");
  assert.match(mig, /ADD COLUMN IF NOT EXISTS email_claimed_at timestamptz,\n\s+ADD COLUMN IF NOT EXISTS email_sent_at timestamptz/);
  assert.match(mig, /SET email_claimed_at = requested_at,\n\s+email_sent_at = requested_at\nWHERE email_sent_at IS NULL/);
  assert.match(mig, /t\.email_sent_at IS NULL\n\s+AND \(t\.email_claimed_at IS NULL\n\s+OR t\.email_claimed_at < now\(\) - interval '10 minutes'\)/);
  assert.match(mig, /IF v_msg_count < 10 AND v_days < 2/); // eligibility unchanged
  assert.match(mig, /REVOKE ALL ON FUNCTION public\.request_testimonial_if_eligible\(uuid\) FROM PUBLIC, anon, authenticated/);
  assert.match(mig, /GRANT EXECUTE ON FUNCTION public\.request_testimonial_if_eligible\(uuid\) TO service_role/);
});
console.log(`PASS ${n}/${n}`);
