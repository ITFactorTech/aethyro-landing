// Download/share honesty (2026-12-29): downloads must not revoke
// their object URL synchronously (can cancel the download), must not
// claim completion the browser never confirmed, and a non-cancel
// navigator.share failure must fall back to copying, not silence.
// Run: node supabase/functions/_tests/node/download-share-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const chat = readFileSync(new URL("app/chat.html", root), "utf8");
const news = readFileSync(new URL("app/newsletter.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("helper defers revoke, appends anchor, never throws", () => {
  assert.match(chat, /function downloadTextFile\(filename,text,type\)\{/);
  assert.match(chat, /setTimeout\(function\(\)\{ URL\.revokeObjectURL\(url\); \},4000\);/);
  assert.match(chat, /document\.body\.appendChild\(a\); a\.click\(\); document\.body\.removeChild\(a\);/);
  assert.match(chat, /\}catch\(e\)\{ return false; \}/);
  // the only revokeObjectURL in chat is the deferred one
  assert.equal((chat.match(/revokeObjectURL/g) || []).length, 1);
});
t("all 3 download sites use helper and gate wording on ok", () => {
  assert.equal((chat.match(/downloadTextFile\(/g) || []).length, 4); // def + 2 receipts + export
  assert.equal((chat.match(/ok\?'Receipt download started':'Download failed/g) || []).length, 2);
  assert.match(chat, /ok\?'Chat download started \(Markdown\)':'Export failed/);
  assert.ok(!chat.includes("Chat exported as Markdown"));
});
t("newsletter share: cancel silent, other failures copy-fallback", () => {
  assert.ok(!news.includes(".catch(function(){});"));
  assert.match(news, /if\(!err \|\| err\.name!=='AbortError'\) copyFallback\(\);/);
  assert.equal((news.match(/copyFallback\(\)/g) || []).length, 3); // def + share-catch + no-share
  assert.match(news, /window\.prompt\('Copy this link:', url\);/);
});
console.log(`download-share-honesty: ${n}/${n} PASS`);
