// Lookup-error conflation + raw error leaks (2026-12-29): transient DB
// failures no longer masquerade as invalid code/token/link (log + 503,
// PGRST116 keeps the exact invalid response); trial-chat and
// setup-auto-topup log detail and return generic errors.
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/lookup-error-conflation.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
const rr = read("supabase/functions/redeem-referral/index.ts");
const st = read("supabase/functions/submit-testimonial/index.ts");
const wt = read("supabase/functions/webhook-routine-trigger/index.ts");
const tc = read("supabase/functions/trial-chat/index.ts");
const sa = read("supabase/functions/setup-auto-topup/index.ts");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("redeem-referral: non-PGRST116 code lookup logs + 503, unknown code still 404", () => {
  assert.match(rr, /if \(codeErr && codeErr\.code !== "PGRST116"\) \{/);
  assert.match(rr, /console\.error\("redeem-referral: code lookup failed", codeErr\.message\);/);
  assert.match(rr, /if \(!codeRow\) return json\(\{ error: "Invalid referral code" \}, 404\);/);
  assert.doesNotMatch(rr, /codeErr \|\| !codeRow/);
});
t("redeem-referral: race-winner lookup error logged, 409 shape unchanged", () => {
  assert.match(rr, /const \{ data: winner, error: winnerErr \} = await admin/);
  assert.match(rr, /console\.error\("redeem-referral: race-winner lookup failed", winnerErr\.message\);/);
});
t("submit-testimonial GET: RPC error logs + 503, valid:false only for real row miss", () => {
  assert.match(st, /console\.error\("submit-testimonial: token check RPC failed", error\.message\);/);
  assert.match(st, /status: 503, headers: \{ \.\.\.CORS, "Content-Type": "application\/json" \}/);
  assert.doesNotMatch(st, /if \(error \|\| !row\)/);
});
t("webhook-routine-trigger: non-PGRST116 token lookup logs + 503, unknown still 404", () => {
  assert.match(wt, /if \(hookErr && hookErr\.code !== "PGRST116"\) \{/);
  assert.match(wt, /console\.error\("webhook-routine-trigger: token lookup failed", hookErr\.message\);/);
  assert.match(wt, /if \(!hook\)\s+return new Response\(JSON\.stringify\(\{ error: "invalid token" \}\)/);
  assert.doesNotMatch(wt, /hookErr \|\| !hook/);
});
t("trial-chat: usage RPC errors logged, no raw message to unauthenticated caller", () => {
  assert.match(tc, /console\.error\("trial-chat: per-IP usage increment failed", rpcErr\.message\);/);
  assert.match(tc, /console\.error\("trial-chat: global usage increment failed", globalErr\.message\);/);
  assert.doesNotMatch(tc, /rate limit check failed: \$\{/);
});
t("setup-auto-topup: catch logs detail, returns generic error", () => {
  assert.match(sa, /console\.error\("setup-auto-topup: setup failed", \(err as Error\)\.message\);/);
  assert.match(sa, /\{ error: "Could not start auto-topup setup, please try again" \}/);
  assert.doesNotMatch(sa, /JSON\.stringify\(\{ error: \(err as Error\)\.message \}\)/);
});
console.log(`lookup-error-conflation: ${n}/${n} PASS`);
