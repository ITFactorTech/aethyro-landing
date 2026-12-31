// Share-link honesty (2026-12-29): a failed existing-token lookup
// must never mint/overwrite share_token (invalidates old links), a
// 0-row mint update must not present a dead link, and a refused
// clipboard must not claim "copied".
// Run: node supabase/functions/_tests/node/share-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const src = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };
const share = src.slice(src.indexOf("$('shareBtn').addEventListener"),
                        src.indexOf("/* Show share button"));

t("conversation id captured once, queries use it", () => {
  assert.match(share, /var convId=currentConvId;/);
  assert.equal((share.match(/\.eq\('id',convId\)/g) || []).length, 3);
  assert.ok(!share.includes(".eq('id',currentConvId)"));
});
t("select error fails before any mint, never conflated with no token", () => {
  assert.ok(share.indexOf("if(existing.error) throw") > 0);
  assert.ok(share.indexOf("if(existing.error) throw") < share.indexOf("crypto.randomUUID"));
  assert.ok(!share.includes("!existing.error &&"));
});
t("mint update verified with select, 0 rows fail", () => {
  assert.match(share, /\.update\(\{share_token:token\}\)\.eq\('id',convId\)\.is\('share_token',null\)\.select\('share_token'\)/);
  assert.ok(share.indexOf("share token update matched no conversation") <
            share.indexOf("var shareUrl="));
});
t("copied claim gated on clipboard success", () => {
  assert.ok(!share.includes(".catch(function(){})"));
  assert.match(share, /await navigator\.clipboard\.writeText\(shareUrl\); copied=true;/);
  assert.ok(share.indexOf("if(copied){") < share.indexOf("Share link copied to clipboard"));
  assert.ok(share.indexOf("if(copied){") < share.indexOf("'✓ Copied'"));
});
t("clipboard failure shows link for manual copy, no copied claim", () => {
  const fb = share.slice(share.indexOf("} else {", share.indexOf("if(copied){")));
  assert.match(fb, /window\.prompt\('Copy your share link:', shareUrl\);/);
  assert.ok(!fb.includes("Copied"));
});
console.log(`share-honesty: ${n}/${n} PASS`);
