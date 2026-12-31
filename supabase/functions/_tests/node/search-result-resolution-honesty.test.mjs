// Search-result resolution honesty (2026-12-30): after a successful
// global search, a failed conversation lookup on click must not claim
// "no linked conversation" or die silently, and a failed document-name
// lookup must not kill the render or pass generic labels off as resolved.
// Run: node supabase/functions/_tests/node/search-result-resolution-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const src = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

const seg = src.slice(src.indexOf("async function runGlobalSearch"), src.indexOf("$('searchForm')"));

t("click lookup distinguishes failure from genuinely no row", () => {
  assert.match(seg, /if\(mr\.error&&mr\.error\.code!=='PGRST116'\)\{ showToast\('Could not open that conversation — try again','err'\); return; \}/);
});
t("click lookup has a rejection handler (no silent dead click)", () => {
  assert.match(seg, /\},function\(\)\{ showToast\('Could not open that conversation — try again','err'\); \}\);/);
});
t("genuine no-linked-conversation message preserved", () => {
  assert.match(seg, /else showToast\('This memory has no linked conversation','err'\);/);
  assert.match(seg, /if\(convId\)\{ loadConversation\(convId\); closeIntelPanel\(\); \}/);
});
t("doc-name lookup error/throw flags failure instead of collapsing", () => {
  assert.match(seg, /if\(dn\.error\|\|!Array\.isArray\(dn\.data\)\) docNamesFailed=true;/);
  assert.match(seg, /\}catch\(e\)\{ docNamesFailed=true; \}/);
  assert.doesNotMatch(seg, /var dn=await supabase\.from\('user_documents'\)[^;]*;\s*\(dn\.data\|\|\[\]\)/);
});
t("doc-name failure renders a visible warning, results still shown", () => {
  assert.match(seg, /Document names could not be loaded — document results are shown without their names/);
});
console.log(`${n}/${n} PASS`);
