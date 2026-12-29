// Copy-button honesty (2026-12-29): no copy site may claim "Copied"
// unless the copy actually succeeded; a refused/absent clipboard must
// surface feedback instead of silence or a false claim.
// Run: node supabase/functions/_tests/node/copy-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const chat = readFileSync(new URL("app/chat.html", root), "utf8");
const dash = readFileSync(new URL("app/dashboard.html", root), "utf8");
const news = readFileSync(new URL("app/newsletter.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("helper in all 3 files checks execCommand boolean, guards clipboard absence", () => {
  for (const src of [chat, dash, news]) {
    assert.match(src, /function copyTextHonest\(text\)\{/);
    assert.match(src, /ok=document\.execCommand\('copy'\)===true;/);
    assert.match(src, /if\(navigator\.clipboard && navigator\.clipboard\.writeText\)\{/);
    assert.match(src, /return Promise\.resolve\(fallback\(\)\);/);
  }
});
t("no raw clipboard write outside helper / share-link arm", () => {
  // guard+call in helper each file; chat also has pre-existing share arm
  assert.equal((chat.match(/navigator\.clipboard\.writeText/g) || []).length, 3);
  assert.equal((dash.match(/navigator\.clipboard\.writeText/g) || []).length, 2);
  assert.equal((news.match(/navigator\.clipboard\.writeText/g) || []).length, 2);
});
t("chat sites gate Copied on ok and report failure", () => {
  assert.equal((chat.match(/copyTextHonest\(/g) || []).length, 5); // def + msg/code/ref/webhook
  assert.match(chat, /btn\.textContent=ok\?'Copied!':'Copy failed';/);
  assert.match(chat, /showToast\('Copy failed/);
  assert.equal((chat.match(/'Copy failed'; \$\('(ref|webhook)LinkInput'\)\.focus\(\); \$\('(ref|webhook)LinkInput'\)\.select\(\);/g) || []).length, 2);
});
t("dashboard copyRef + one-time API key copy gate on ok", () => {
  assert.equal((dash.match(/copyTextHonest\(/g) || []).length, 3); // def + copyRef + apiKey
  assert.match(dash, /btn\.textContent = ok \? 'Copied!' : 'Copy failed';/);
  assert.match(dash, /Copy failed — select the key above and copy it manually before leaving/);
  assert.ok(!dash.includes("apiKeysMsg('Copied.', 'ok'); });"));
});
t("newsletter share gates checkmark, prompts URL on failure", () => {
  assert.equal((news.match(/copyTextHonest\(/g) || []).length, 2); // def + share
  assert.ok(news.indexOf("if(ok){") < news.indexOf("'✓ Copied'"));
  assert.match(news, /window\.prompt\('Copy this link:', url\);/);
});
console.log(`copy-honesty: ${n}/${n} PASS`);
