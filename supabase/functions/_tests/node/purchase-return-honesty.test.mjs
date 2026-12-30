// Purchase-return honesty (2026-12-30): a failed balance check after
// Stripe checkout must not be reported as credits landing, and an
// unknown starting balance must not count the whole existing balance
// as newly added credits.
// Run: node supabase/functions/_tests/node/purchase-return-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const src = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

const seg = src.slice(src.indexOf("async function handlePurchaseReturn"), src.indexOf("function enterAnonymousMode"));
const bal = src.slice(src.indexOf("async function refreshBalance"), src.indexOf("var sessionCostTotal"));

t("refreshBalance reports success only for an applied numeric balance", () => {
  assert.match(bal, /if\(r\.error\|\|typeof r\.data!=='number'\|\|!isFinite\(r\.data\)\) return false;/);
  assert.match(bal, /setBalance\(r\.data\);\s*return true;/);
  assert.match(bal, /\}catch\(e\)\{ return false; \}/);
});
t("placeholder starting balance is unknown, not zero", () => {
  assert.match(seg, /var beforeKnown=\/\^\\d\+\$\/\.test\(beforeText\);/);
  assert.doesNotMatch(seg, /var before=parseInt\(\$\('balanceVal'\)\.textContent\)\|\|0;/);
});
t("credits-added claim requires known before and a successful read", () => {
  assert.match(seg, /if\(beforeKnown&&now>before\)\{/);
  assert.match(seg, /if\(!\(await refreshBalance\(\)\)\) continue;/);
});
t("unknown before confirms balance without inventing an amount", () => {
  assert.match(seg, /Your credit balance is up to date — see the balance above\./);
});
t("all balance checks failing never asserts payment/credits landing", () => {
  assert.match(seg, /if\(!sawBalance\)\{\s*showToast\('We could not check your credit balance — reload to see whether your credits have landed\./);
  // the landing message remains only for confirmed reads with no increase
  assert.ok(seg.indexOf("!sawBalance") < seg.indexOf("Credits can take a moment"));
});
console.log(`${n}/${n} PASS`);
