// Checkout session-creation rate limit (2026-12-28): 20/hour/user
// shared across buy-credits + setup-auto-topup, counted after
// pack+auth validation, before Stripe; RPC error fails OPEN.
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/checkout-limit.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  CHECKOUT_MAX_CREATIONS_PER_HOUR,
  CHECKOUT_RATE_LIMIT_KEY_TYPE,
  checkoutOverLimit,
  checkoutWindowStart,
} from "../../_shared/checkout-limit.ts";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };

await t("cap is 20/hour; over only above cap", () => {
  assert.equal(CHECKOUT_MAX_CREATIONS_PER_HOUR, 20);
  assert.equal(CHECKOUT_RATE_LIMIT_KEY_TYPE, "checkout_create");
  for (const c of [0, 1, 19, 20]) assert.equal(checkoutOverLimit(c), false, String(c));
  for (const c of [21, 100, 100000]) assert.equal(checkoutOverLimit(c), true, String(c));
  // Junk counts are not "over" (caller fails open on RPC error).
  for (const c of [null, undefined, NaN, Infinity, "21", {}, []])
    assert.equal(checkoutOverLimit(c), false, JSON.stringify(c));
});
await t("window is the fixed UTC hour containing now", () => {
  assert.equal(checkoutWindowStart(Date.parse("2026-12-28T22:36:48.123Z")),
    "2026-12-28T22:00:00.000Z");
  assert.equal(checkoutWindowStart(Date.parse("2026-12-28T22:59:59.999Z")),
    "2026-12-28T22:00:00.000Z");
  assert.equal(checkoutWindowStart(Date.parse("2026-12-28T23:00:00.000Z")),
    "2026-12-28T23:00:00.000Z");
  assert.equal(checkoutWindowStart(0), "1970-01-01T00:00:00.000Z");
});
for (const fn of ["buy-credits", "setup-auto-topup"]) {
  await t(`${fn}: pack+auth < limit < Stripe; shared key; fail-open 429`, () => {
    const src = read(`supabase/functions/${fn}/index.ts`);
    const pack = src.indexOf('"invalid pack"');
    const auth = src.indexOf('"not authenticated"');
    const limit = src.indexOf('supabase.rpc("increment_rate_limit"');
    const stripe = src.indexOf("stripe.checkout.sessions.create");
    assert.ok(pack > -1 && auth > pack, "pack validated before auth result used");
    assert.ok(limit > auth, "limit after pack+auth validation");
    assert.ok(stripe > limit, "limit counted before Stripe session creation");
    assert.match(src, /p_key_type: CHECKOUT_RATE_LIMIT_KEY_TYPE/);
    assert.match(src, /p_key_value: user\.id/);
    assert.match(src, /p_window_start: checkoutWindowStart\(Date\.now\(\)\)/);
    // RPC error logs and proceeds (fail-open); over -> 429 + Retry-After.
    assert.match(src, /if \(rlErr\) \{\s*console\.error\("[^"]*\(failing open\)"/s);
    assert.match(src, /\} else if \(checkoutOverLimit\(rlCount\)\) \{/);
    assert.match(src, /status: 429, headers: \{ \.\.\.CORS, "Content-Type": "application\/json", "Retry-After": "3600" \}/);
  });
}
await t("buy-credits: limit precedes funnel logging", () => {
  const src = read("supabase/functions/buy-credits/index.ts");
  assert.ok(src.indexOf('supabase.rpc("increment_rate_limit"') <
    src.indexOf("await logFunnelEvent"), "rate-limited spam writes no funnel row");
});
console.log(`PASS ${n}/${n}`);
