// Low-credit cooldown claim (2026-12-28): atomic pre-send claim replaces
// check-then-send-then-mark; chat caller no longer marks warned_at.
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/low-credit-claim.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  lowCreditClaimOutcome,
  lowCreditCutoffIso,
  lowCreditReleaseIso,
} from "../../_shared/low-credit-claim.ts";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };

await t("cutoff is exactly 7d back, release 1s before cutoff", () => {
  const now = Date.parse("2026-12-28T21:06:00.000Z");
  assert.equal(lowCreditCutoffIso(now), "2026-12-21T21:06:00.000Z");
  assert.equal(lowCreditReleaseIso(now), "2026-12-21T21:05:59.000Z");
  assert.ok(lowCreditReleaseIso(now) < lowCreditCutoffIso(now));
});
await t("claim outcome: claimed / cooldown / failed", () => {
  assert.equal(lowCreditClaimOutcome([{ id: "u" }], null), "claimed");
  assert.equal(lowCreditClaimOutcome([], null), "cooldown");
  assert.equal(lowCreditClaimOutcome(null, null), "cooldown");
  assert.equal(lowCreditClaimOutcome([{ id: "u" }], new Error("db")), "failed");
});
const src = read("supabase/functions/send-low-credit-email/index.ts");
await t("recipient resolved before claim, claim before Resend, no post-send mark", () => {
  const userAt = src.indexOf("getUserById(user_id)");
  const claimAt = src.indexOf(".update({ [cooldownColumn]: claimTs })");
  const resendAt = src.indexOf("https://api.resend.com/emails");
  assert.ok(userAt > 0 && claimAt > userAt && resendAt > claimAt);
  assert.match(src, /\.or\(`\$\{cooldownColumn\}\.is\.null,\$\{cooldownColumn\}\.lt\.\$\{lowCreditCutoffIso\(Date\.now\(\)\)\}`\)/);
  assert.doesNotMatch(src, /Mark warned/);
  assert.equal((src.match(/\.update\(\{ \[cooldownColumn\]/g) || []).length, 2); // claim + release only
});
await t("fail-closed: claim error 503, cooldown skip shape unchanged", () => {
  assert.match(src, /cooldown claim failed" \}\), \{ status: 503 \}/);
  assert.match(src, /\{ skipped: true, reason: "cooldown" \}/);
  assert.match(src, /\{ sent: true, id: resData\.id \}/);
});
await t("explicit Resend failure releases own claim; thrown keeps it", () => {
  assert.match(src, /\.update\(\{ \[cooldownColumn\]: lowCreditReleaseIso\(Date\.now\(\)\) \}\)\n\s+\.eq\("id", user_id\)\n\s+\.eq\(cooldownColumn, claimTs\)/);
  assert.match(src, /send outcome unknown, claim kept" \}\), \{ status: 502 \}/);
});
await t("chat caller: invoke gate only, never marks warned_at", () => {
  const chat = read("supabase/functions/chat/index.ts");
  assert.doesNotMatch(chat, /update\(\{ (low_credit_warned_at|credits_depleted_warned_at):/);
  assert.match(chat, /owns\n    \/\/ the 7-day cooldown via its atomic claim/);
  assert.equal((chat.match(/await maybeTriggerLowCredit\(/g) || []).length, 1); // deduped 2026-12-29
  assert.equal((chat.match(/functions\.invoke\("send-low-credit-email"/g) || []).length, 0);
});
console.log(`PASS ${n}/${n}`);
