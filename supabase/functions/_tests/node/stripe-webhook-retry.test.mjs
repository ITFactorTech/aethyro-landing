// Stripe-webhook retry/fail-closed (2026-12-29): non-grant side effects
// throw on transient DB errors so Stripe re-delivers (permanent logs),
// 0-row subscription update retries, unknown/incomplete/paused status
// fails closed to past_due instead of active.
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/stripe-webhook-retry.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const src = readFileSync(new URL("supabase/functions/stripe-webhook/index.ts", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("throwIfTransient: permanent logs, transient throws", () => {
  assert.match(src, /function throwIfTransient\(label: string/);
  assert.match(src, /if \(isPermanentDbError\(error\.code\)\) \{/);
  assert.match(src, /throw new Error\(`\$\{label\} failed: \$\{error\.message\}`\)/);
});
t("setup/checkout/subscription DB errors retry, none log+200", () => {
  for (const v of ["autoErr", "profErr", "subErr", "updErr", "delErr"])
    assert.match(src, new RegExp(`throwIfTransient\\("[^"]+", ${v}\\);`), v);
  assert.doesNotMatch(src, /console\.error\("(auto-topup profile update|profiles update|subscriptions upsert|subscriptions update|subscriptions cancel update) failed"/);
});
t("profile lookup error throws (out-of-order race heals on retry)", () => {
  assert.match(src, /if \(lookupErr\) throw new Error\(`profile lookup failed for subscription/);
  assert.doesNotMatch(src, /profile lookup failed", lookupErr\.message/);
});
t("0-row subscription update throws; deleted 0-row logs only", () => {
  assert.match(src, /\}\)\.eq\("user_id", profile\.id\)\.select\("user_id"\);/);
  assert.match(src, /if \(!updRows\?\.length\) \{\s+throw new Error\(`subscriptions row missing/);
  assert.match(src, /if \(!delErr && !delRows\?\.length\) \{/);
});
t("status fail-closed: incomplete/paused/unknown -> past_due, never active default", () => {
  assert.match(src, /incomplete: "past_due",/);
  assert.match(src, /paused: "past_due",/);
  assert.match(src, /const dbStatus = statusMap\[sub\.status\] \?\? "past_due";/);
  assert.doesNotMatch(src, /statusMap\[sub\.status\] \?\? "active"/);
  assert.match(src, /unknown Stripe subscription status, failing closed to past_due/);
});
console.log(`PASS ${n}/${n}`);
