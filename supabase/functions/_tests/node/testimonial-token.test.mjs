// Testimonial token expiry + shape (2026-12-28): 90-day TTL in RPCs,
// malformed/non-string input is 400, never an unhandled throw.
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/testimonial-token.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  TESTIMONIAL_TOKEN_TTL_DAYS,
  isTestimonialToken,
  parseSubmitBody,
} from "../../_shared/testimonial-token.ts";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };
const TOK = "a".repeat(48);

await t("token shape: 48 lowercase hex only", () => {
  assert.equal(TESTIMONIAL_TOKEN_TTL_DAYS, 90);
  assert.equal(isTestimonialToken(TOK), true);
  assert.equal(isTestimonialToken("0123456789abcdef".repeat(3)), true);
  for (const bad of ["A".repeat(48), "a".repeat(47), "a".repeat(49),
    "g".repeat(48), "", 42, null, undefined, {}, [TOK]])
    assert.equal(isTestimonialToken(bad), false, String(bad));
});
await t("parse: valid body trims, caps name, strict consent", () => {
  assert.deepEqual(
    parseSubmitBody({ token: TOK, content: "  great  ", display_name: " x".repeat(60), consent: true }),
    { token: TOK, content: "great", displayName: (" x".repeat(60)).trim().slice(0, 80), consent: true });
  assert.equal(parseSubmitBody({ token: TOK, content: "hi" }).consent, false);
  assert.equal(parseSubmitBody({ token: TOK, content: "hi", consent: "yes" }).consent, false);
});
await t("parse: non-string / oversize / empty -> null, no throw", () => {
  for (const bad of [null, "x", 42, [], { token: 42, content: "hi" },
    { token: TOK, content: { x: 1 } }, { token: TOK, content: ["hi"] },
    { token: TOK, content: "hi", display_name: 7 },
    { token: TOK, content: "   " }, { token: TOK, content: "x".repeat(1001) },
    { content: "hi" }])
    assert.equal(parseSubmitBody(bad), null, JSON.stringify(bad)?.slice(0, 60));
  assert.ok(parseSubmitBody({ token: TOK, content: "x".repeat(1000) }));
});
await t("edge: malformed GET short-circuits, POST parses before RPC", () => {
  const src = read("supabase/functions/submit-testimonial/index.ts");
  assert.ok(src.indexOf("isTestimonialToken(token)") < src.indexOf('rpc("check_testimonial_token"'));
  assert.ok(src.indexOf("parseSubmitBody(rawBody)") < src.indexOf('rpc("submit_testimonial_response"'));
  assert.doesNotMatch(src, /\(body\.\w+ \|\| ""\)\.trim\(\)/);
});
await t("migration: 90d expiry both RPCs, pending-only submit, grants", () => {
  const mig = read("supabase/migrations/20261228000010_testimonial_token_expiry.sql");
  assert.equal((mig.match(/> now\(\) - interval '90 days'/g) || []).length, 2);
  assert.match(mig, /AND status = 'pending'\n\s+AND submitted_at IS NULL/);
  assert.match(mig, /\(t\.submitted_at IS NOT NULL\)\n\s+OR \(t\.status = 'pending'/);
  assert.match(mig, /REVOKE ALL ON FUNCTION public\.check_testimonial_token\(text\) FROM PUBLIC, anon, authenticated/);
  assert.match(mig, /GRANT EXECUTE ON FUNCTION public\.submit_testimonial_response\(text, text, text, boolean\) TO service_role/);
});
console.log(`PASS ${n}/${n}`);
