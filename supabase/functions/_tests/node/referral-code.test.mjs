// Referral code shape gate (2026-12-28): 8 uppercase hex only,
// malformed rejected before DB lookup, heal check runs first.
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/referral-code.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { normalizeReferralCode } from "../../_shared/referral-code.ts";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };

await t("normalize: valid codes trim + uppercase", () => {
  assert.equal(normalizeReferralCode("ABCDEF12"), "ABCDEF12");
  assert.equal(normalizeReferralCode("  abcdef12 "), "ABCDEF12");
  assert.equal(normalizeReferralCode("01234567"), "01234567");
  assert.equal(normalizeReferralCode("deadbeef"), "DEADBEEF");
});
await t("normalize: malformed / non-string -> null, no throw", () => {
  for (const bad of ["", "   ", "ABCDEF1", "ABCDEF123", "GHIJKLMN",
    "ABCDEF1Z", "ABCD EF12", "x".repeat(10000), 42, 0, null, undefined,
    true, {}, [], ["ABCDEF12"], { code: "ABCDEF12" }])
    assert.equal(normalizeReferralCode(bad), null, JSON.stringify(bad)?.slice(0, 40));
});
await t("edge: heal before shape rejection, rejection before age/lookup", () => {
  const src = read("supabase/functions/redeem-referral/index.ts");
  assert.match(src, /normalizeReferralCode\(/);
  assert.doesNotMatch(src, /\(body\.code \?\? ""\)\.trim\(\)/);
  const heal = src.indexOf("if (existingEvent)");
  const reject = src.indexOf('if (!code) return json({ error: "Invalid referral code" }, 400)');
  const age = src.indexOf("MAX_AGE_HOURS * 3600");
  const lookup = src.indexOf('.from("referral_codes")');
  assert.ok(heal > -1 && reject > heal, "heal precedes shape rejection");
  assert.ok(age > reject && lookup > reject, "rejection precedes age + lookup");
  // Valid-shape unknown code keeps its distinct 404; a non-PGRST116
  // lookup error is a 503 outage, not an invalid code (2026-12-29).
  assert.match(src, /if \(!codeRow\) return json\(\{ error: "Invalid referral code" \}, 404\)/);
  assert.match(src, /codeErr\.code !== "PGRST116"/);
});
await t("client: ?ref= capture stores only well-shaped codes", () => {
  const src = read("index.html");
  assert.match(src, /\/\^\[0-9A-F\]\{8\}\$\/\.test\(ref\)/);
  assert.doesNotMatch(src, /setItem\('aethyro_ref',ref\.trim\(\)\.toUpperCase\(\)\)/);
});
console.log(`PASS ${n}/${n}`);
