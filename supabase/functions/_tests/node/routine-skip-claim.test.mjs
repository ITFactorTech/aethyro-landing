// Routine skipped-email cooldown claim (2026-12-28): atomic pre-send
// claim bounds no-credits skipped mail to 1/routine/24h (was every slot).
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/routine-skip-claim.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  routineSkipClaimOutcome,
  routineSkipCutoffIso,
  routineSkipReleaseIso,
} from "../../_shared/routine-skip-claim.ts";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };

await t("cutoff is exactly 24h back, release 1s before cutoff", () => {
  const now = Date.parse("2026-12-28T21:36:00.000Z");
  assert.equal(routineSkipCutoffIso(now), "2026-12-27T21:36:00.000Z");
  assert.equal(routineSkipReleaseIso(now), "2026-12-27T21:35:59.000Z");
  assert.ok(routineSkipReleaseIso(now) < routineSkipCutoffIso(now));
});
await t("claim outcome: claimed / cooldown / failed", () => {
  assert.equal(routineSkipClaimOutcome([{ id: "r" }], null), "claimed");
  assert.equal(routineSkipClaimOutcome([], null), "cooldown");
  assert.equal(routineSkipClaimOutcome(null, null), "cooldown");
  assert.equal(routineSkipClaimOutcome([{ id: "r" }], new Error("db")), "failed");
});
const src = read("supabase/functions/send-routine-result-email/index.ts");
await t("recipient before claim, claim before Resend, claim scoped to owner", () => {
  const userAt = src.indexOf("getUserById(user_id)");
  const claimAt = src.indexOf(".update({ skipped_email_warned_at: claimTs })");
  const resendAt = src.indexOf("https://api.resend.com/emails");
  assert.ok(userAt > 0 && claimAt > userAt && resendAt > claimAt);
  assert.match(src, /\.eq\("id", routine_id\)\n\s+\.eq\("user_id", user_id\)/);
  assert.match(src, /\.or\(`skipped_email_warned_at\.is\.null,skipped_email_warned_at\.lt\.\$\{routineSkipCutoffIso\(Date\.now\(\)\)\}`\)/);
  assert.equal((src.match(/\.update\(\{ skipped_email_warned_at:/g) || []).length, 2); // claim + release only
});
await t("only skipped+routine_id claimed; fail-closed shapes", () => {
  assert.match(src, /if \(skipped && typeof routine_id === "string" && routine_id\)/);
  assert.match(src, /cooldown claim failed" \}\), \{ status: 503 \}/);
  assert.match(src, /\{ skipped: true, reason: "cooldown" \}/);
  assert.match(src, /\{ sent: true, id: resData\?\.id \?\? null \}/);
});
await t("explicit Resend failure releases own claim; thrown keeps it", () => {
  assert.match(src, /\.update\(\{ skipped_email_warned_at: routineSkipReleaseIso\(Date\.now\(\)\) \}\)\n\s+\.eq\("id", routine_id\)\n\s+\.eq\("skipped_email_warned_at", claimTs\)/);
  assert.match(src, /send outcome unknown, claim kept" \}\), \{ status: 502 \}/);
});
await t("caller passes routine_id; migration adds column, no backfill", () => {
  const caller = read("supabase/functions/run-routines/index.ts");
  assert.match(caller, /routine_id: routine\.id, routine_name: routine\.name, skipped: true/);
  const mig = read("supabase/migrations/20261228000008_routine_skipped_email_claim.sql");
  assert.match(mig, /ADD COLUMN IF NOT EXISTS skipped_email_warned_at timestamptz/);
  assert.doesNotMatch(mig, /UPDATE public\.user_routines/);
});
console.log(`PASS ${n}/${n}`);
