// Newsletter signup count honesty (2026-12-30 q30): free signup paging
// gets the premium path's exact-count guard — mid-load total change or
// short collect fails loud (503) before the broadcast claim, never a
// silently incomplete recipient list the claim blocks forever.
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/newsletter-signup-count-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };
const src = read("supabase/functions/send-newsletter/index.ts");
const signupAt = src.indexOf('admin.from("newsletter_signups")');
const claimAt = src.indexOf(".update({ broadcast_claimed_at: claimTs })");

await t("signup select requests exact count", () => {
  assert.ok(signupAt > 0);
  assert.match(src, /from\("newsletter_signups"\)\.select\("email", \{ count: "exact" \}\)/);
});
await t("mid-load signup total change -> 503 before claim", () => {
  assert.match(src, /signup total changed mid-load", expected, r\.count/);
  assert.ok(src.indexOf("signup total changed mid-load") < claimAt);
});
await t("short signup collect -> 503 before claim", () => {
  assert.match(src, /if \(expected !== null && rawRecipients\.length !== expected\) \{\n\s+console\.error\("send-newsletter: signup load incomplete"/);
  assert.ok(src.indexOf("signup load incomplete") < claimAt);
});
await t("premium guard retained, both paths guarded", () => {
  assert.match(src, /subscriber total changed mid-load/);
  assert.match(src, /subscriber load incomplete/);
  assert.equal((src.match(/count: "exact"/g) || []).length, 2);
});
await t("signup load error still 503, claim/send unchanged", () => {
  assert.match(src, /signup load failed", r\.error\.message/);
  assert.ok(claimAt > signupAt);
});
console.log(`PASS ${n}/${n}`);
