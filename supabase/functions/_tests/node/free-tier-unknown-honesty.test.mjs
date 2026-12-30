// Free-tier unknown honesty (2026-12-30): a failed credit_ledger
// tier read must not default the UI to the paid tier — the cloud
// note would name the wrong provider (free accounts go to OpenAI)
// and the cost estimate the wrong rate. Null data is not proof of
// no purchase either.
// Run: node supabase/functions/_tests/node/free-tier-unknown-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const src = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("tier starts unknown and applyFreeTier marks it known", () => {
  assert.match(src, /var freeTierKnown=false;/);
  assert.match(src, /function applyFreeTier\(on\)\{\n\s+isFreeTier=!!on;\n\s+freeTierKnown=true;/);
});
t("only an array row list proves the tier", () => {
  assert.match(src, /if\(!r\.error && Array\.isArray\(r\.data\)\)\{ applyFreeTier\(r\.data\.length===0\); return; \}/);
  assert.doesNotMatch(src, /applyFreeTier\(!\(r\.data&&r\.data\.length\)\)/);
});
t("failed read retries once, never silently defaults to paid", () => {
  assert.doesNotMatch(src, /detectFreeTier\(\)\{\n(?:.*\n)*?\s*\}catch\(e\)\{\}/);
  assert.match(src, /if\(!attempt\) setTimeout\(function\(\)\{ detectFreeTier\(1\); \}, 3000\);/);
});
t("unknown tier: cloud note discloses provider uncertainty", () => {
  assert.match(src, /checking your account tier: free-credit accounts are served by OpenAI/);
});
t("unknown tier: cost estimate shows no unverified number", () => {
  assert.match(src, /if\(session && !freeTierKnown\)\{ el\.textContent='cost depends on your account tier · '; return; \}/);
});
console.log(`${n}/${n} PASS`);
