// Referral attempt rate limit (2026-12-28): 10/hour/user, counted
// before lookup, heal never limited, RPC error fails closed 503.
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/referral-limit.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  REFERRAL_MAX_ATTEMPTS_PER_HOUR,
  referralOverLimit,
  referralWindowStart,
} from "../../_shared/referral-limit.ts";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };

await t("cap is 10/hour; over only above cap", () => {
  assert.equal(REFERRAL_MAX_ATTEMPTS_PER_HOUR, 10);
  for (const c of [0, 1, 9, 10]) assert.equal(referralOverLimit(c), false, String(c));
  for (const c of [11, 100, 100000]) assert.equal(referralOverLimit(c), true, String(c));
  // Junk counts are not "over" (caller fails closed on RPC error).
  for (const c of [null, undefined, NaN, Infinity, "11", {}, []])
    assert.equal(referralOverLimit(c), false, JSON.stringify(c));
});
await t("window is the fixed UTC hour containing now", () => {
  assert.equal(referralWindowStart(Date.parse("2026-12-28T22:06:48.123Z")),
    "2026-12-28T22:00:00.000Z");
  assert.equal(referralWindowStart(Date.parse("2026-12-28T22:59:59.999Z")),
    "2026-12-28T22:00:00.000Z");
  assert.equal(referralWindowStart(Date.parse("2026-12-28T23:00:00.000Z")),
    "2026-12-28T23:00:00.000Z");
  assert.equal(referralWindowStart(0), "1970-01-01T00:00:00.000Z");
});
await t("edge: heal < shape/age/blocked < limit < lookup; fail-closed", () => {
  const src = read("supabase/functions/redeem-referral/index.ts");
  const heal = src.indexOf("if (existingEvent)");
  const shape = src.indexOf('if (!code) return json({ error: "Invalid referral code" }, 400)');
  const limit = src.indexOf('p_key_type: "referral_redeem"');
  const lookup = src.indexOf('.from("referral_codes")');
  assert.ok(heal > -1 && shape > heal, "heal precedes shape rejection");
  assert.ok(limit > shape, "limit after shape/age/blocked checks");
  assert.ok(lookup > limit, "limit counted before code lookup");
  assert.match(src, /p_key_value: user\.id/);
  assert.match(src, /p_window_start: referralWindowStart\(Date\.now\(\)\)/);
  // RPC error -> 503 (fail closed), over -> 429 + Retry-After.
  assert.match(src, /if \(rlErr\) \{[^}]*return json\(\{ error: "Temporarily unavailable" \}, 503\)/s);
  assert.match(src, /if \(referralOverLimit\(rlCount\)\)/);
  assert.match(src, /status: 429, headers: \{ "Content-Type": "application\/json", "Retry-After": "3600"/);
  // No migration needed: reuses service_role-only increment_rate_limit.
  assert.match(src, /admin\.rpc\("increment_rate_limit"/);
});
console.log(`PASS ${n}/${n}`);
