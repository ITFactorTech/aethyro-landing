// Newsletter reaction shape honesty (2026-12-30 q30 2206): truthy
// non-array reaction data reaches the unknown-counts disclosure
// instead of throwing on forEach; malformed/duplicate rows disclose
// unknown rather than rendering garbage as known counts.
// Run: node supabase/functions/_tests/node/newsletter-reaction-shape-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const nl = readFileSync(new URL("app/newsletter.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("non-array data cannot throw: iteration gated on Array.isArray", () => {
  assert.match(nl, /var reactKnown=!!reactR&&!reactR\.error&&Array\.isArray\(reactR\.data\);/);
  assert.match(nl, /if\(reactKnown\)\{\s*reactR\.data\.forEach/);
  assert.ok(!nl.includes("(reactR.data||[]).forEach"));
});
t("malformed row flips reactKnown false, not a crash or garbage count", () => {
  assert.match(nl, /!r\|\|typeof r\.emoji!=='string'\|\|!r\.emoji/);
  assert.match(nl, /typeof r\.count!=='number'\|\|!isFinite\(r\.count\)\|\|r\.count<0/);
  assert.match(nl, /reactKnown=false; return;/);
});
t("duplicate emoji discloses unknown instead of silent last-wins", () => {
  assert.match(nl, /Object\.prototype\.hasOwnProperty\.call\(reactMap,r\.emoji\)/);
});
t("valid rows still populate the map; empty array stays known-zero", () => {
  assert.match(nl, /reactMap\[r\.emoji\]=r\.count;/);
  assert.match(nl, /var count=reactKnown \? \(reactMap\[em\.e\]\|\|0\) : '\\u2014';/);
});
t("unknown counts keep em-dash + disclosure, never zero-claimed", () => {
  assert.match(nl, /if\(!reactKnown\) html\+='<p[^>]*>Reaction counts could not load right now\.<\/p>';/);
});
console.log(`newsletter-reaction-shape-honesty: ${n}/${n} PASS`);
