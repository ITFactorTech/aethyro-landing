// Reaction-count unknown honesty (2026-12-30): a failed reaction
// read must not render 0 for every emoji (false "nobody reacted"),
// and the click handler must not build an optimistic count on that
// false base. Unknown stays an em dash until the server returns a
// real number; rollback restores the exact prior text.
// Run: node supabase/functions/_tests/node/reaction-count-unknown-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const src = readFileSync(new URL("app/newsletter.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("buildReactions takes reactKnown and renders dash when unknown", () => {
  assert.match(src, /buildReactions\(slug, reactMap, reactKnown\)/);
  assert.match(src, /function buildReactions\(slug, reactMap, reactKnown\)/);
  assert.match(src, /var count=reactKnown \? \(reactMap\[em\.e\]\|\|0\) : '\\u2014';/);
});
t("no unconditional zero count remains", () => {
  assert.doesNotMatch(src, /var count=reactMap\[em\.e\]\|\|0;/);
});
t("click base is null when count text is not numeric", () => {
  assert.match(src, /var prior=countEl\.textContent;/);
  assert.match(src, /var cur=isNaN\(parsed\) \? null : parsed;/);
  assert.doesNotMatch(src, /parseInt\(countEl\.textContent\)\|\|0/);
});
t("optimistic increment only from a known base", () => {
  assert.match(src, /if\(cur!==null\) countEl\.textContent=cur\+1;/);
});
t("server number wins on confirm; rollback restores prior text", () => {
  // Strengthened 2026-12-31 q30 0006: only a contract-valid count
  // (validReactionResult) confirms, not any typeof-number reply.
  assert.match(src, /if\(r&&!r\.error&&validReactionResult\(r\.data,cur\)\)\{\s*confirmed=true; countEl\.textContent=r\.data;\s*\}/);
  assert.match(src, /countEl\.textContent=prior;/);
});
console.log(`${n}/${n} PASS`);
