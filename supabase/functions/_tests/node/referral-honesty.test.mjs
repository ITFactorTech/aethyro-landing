// Referral honesty (2026-12-29): the stored referral code survives
// transient redeem failures (server heal path stays reachable), and
// the share modal never renders/copies a placeholder ?ref=… link.
// Run: node supabase/functions/_tests/node/referral-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const chat = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

const redeem = chat.slice(chat.indexOf("async function tryRedeemReferral"),
  chat.indexOf("async function loadReferralCode"));

t("redeem: stored code not cleared before the fetch", () => {
  assert.ok(redeem.indexOf("fetch(") < redeem.indexOf("clearRef(); showToast('Referral redeemed"),
    "first clear must follow the fetch");
  assert.ok(!/if\(!ref\) return;\s*try\{ localStorage\.removeItem/.test(redeem));
});
t("redeem: terminal 400/403/404 clears with server reason", () => {
  assert.match(redeem, /if\(r\.status===400\|\|r\.status===403\|\|r\.status===404\)\{\s*\/\*[^*]*\*\/\s*clearRef\(\);/);
  assert.match(redeem, /showToast\(d\.error\|\|'That referral code could not be redeemed','err'\);/);
});
t("redeem: 409 clears only when heal applied, else kept for retry", () => {
  assert.match(redeem, /if\(r\.status===409 && d\.credits_applied!==false\)\{/);
});
t("redeem: retryable/thrown keeps code, says it will retry", () => {
  const hits = redeem.match(/it will retry on your next visit/g) || [];
  assert.equal(hits.length, 2); // non-terminal status + thrown fetch
  assert.match(redeem, /var d=await r\.json\(\)\.catch\(function\(\)\{ return \{\}; \}\);/);
});
t("share load: error flags unknown, PGRST116 is confirmed none", () => {
  assert.match(chat, /if\(r\.error && r\.error\.code!=='PGRST116'\) throw r\.error;\s*\/\* PGRST116 = confirmed no code row; anything else is unknown\. \*\//);
  assert.match(chat, /\}catch\(e\)\{ referralCodeUnknown=true; \}/);
});
t("share modal: retries load, placeholder link gone, copy gated", () => {
  assert.ok(!chat.includes("userReferralCode||'…'"));
  assert.match(chat, /async function openReferralModal\(\)\{\s*\$\('referralModal'\)\.classList\.add\('show'\);\s*if\(!userReferralCode\)\{/);
  assert.match(chat, /Couldn't load your referral link — close and reopen to retry/);
  assert.match(chat, /No referral code found for this account yet/);
  assert.match(chat, /\$\('refCopyBtn'\)\.disabled=true;/);
  assert.match(chat, /if\(!userReferralCode\)\{ showToast\("Your referral link hasn't loaded — reopen to retry",'err'\); return; \}/);
});
console.log(`${n}/${n} PASS`);
