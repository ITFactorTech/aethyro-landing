// Drip recipient+claim (2026-12-28): caller email never trusted, stamp claimed pre-send.
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/drip-claim.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };
const { dripStampCol, claimOutcome } =
  await import(new URL("supabase/functions/_shared/drip-claim.ts", root).href);
await t("stamp col mapping, unknown types null", () => {
  assert.equal(dripStampCol("welcome"), "welcome_sent_at");
  assert.equal(dripStampCol("engagement"), "engagement_sent_at");
  assert.equal(dripStampCol("reengagement"), "reengagement_sent_at");
  assert.equal(dripStampCol("winback"), null);
  assert.equal(dripStampCol("__proto__"), null);
  assert.equal(dripStampCol(42), null);
});
await t("claim outcome fail-closed", () => {
  assert.equal(claimOutcome([{ user_id: "x" }], null), "claimed");
  assert.equal(claimOutcome([], null), "already_sent");
  assert.equal(claimOutcome(null, null), "already_sent");
  assert.equal(claimOutcome([{ user_id: "x" }], new Error("db")), "failed");
});
await t("function derives recipient and claims before send", () => {
  const src = read("supabase/functions/send-welcome-email/index.ts");
  assert.match(src, /email = ownerRes\.user\.email;/);
  const claimAt = src.indexOf(".is(claimCol, null)");
  const sendAt = src.indexOf('sendEmail(email, "Welcome');
  assert.ok(claimAt > 0 && sendAt > claimAt, "claim precedes welcome send");
  assert.match(src, /\.update\(\{ \[claimCol\]: null \}\)\.eq\("user_id", userId\)\.eq\(claimCol, claimTs\)/);
  // No post-send stamp upserts remain for the three claimed types.
  assert.doesNotMatch(src, /welcome_sent_at: new Date\(\)\.toISOString\(\)/);
  assert.doesNotMatch(src, /engagement_sent_at: new Date\(\)\.toISOString\(\)/);
});
console.log(`PASS ${n}/${n}`);
