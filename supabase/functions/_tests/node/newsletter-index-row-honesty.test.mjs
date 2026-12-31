// Newsletter index row honesty (2026-12-30 q30): listIssues and the
// premium gate guarded only Array.isArray on newsletter_index rows, so
// a null row threw (it.body / x.slug), a missing slug linked to
// ?i=undefined, an invalid published_at printed "Invalid Date", and a
// truthy non-boolean is_premium mislabeled free vs subscriber; issue
// numbering assumed unique slugs in DESC order unchecked. Validate
// every row (and slug uniqueness + DESC order) before render/filter.
// Run: node supabase/functions/_tests/node/newsletter-index-row-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const src = readFileSync(new URL("app/newsletter.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("row validator checks slug/title/summary/premium/date/body shape", () => {
  assert.match(src, /function validIssueRow\(it\)\{/);
  assert.match(src, /typeof it\.slug==='string' && it\.slug!==''/);
  assert.match(src, /typeof it\.title==='string' && it\.title!==''/);
  assert.match(src, /\(it\.summary==null \|\| typeof it\.summary==='string'\)/);
  assert.match(src, /typeof it\.is_premium==='boolean'/);
  assert.match(src, /typeof it\.published_at==='string' && !isNaN\(Date\.parse\(it\.published_at\)\)/);
  assert.match(src, /\(it\.body==null \|\| typeof it\.body==='string'\)/);
});
t("index validator checks array, unique slugs, DESC order", () => {
  assert.match(src, /function validIssueIndex\(rows\)\{/);
  assert.match(src, /if\(!Array\.isArray\(rows\)\) return false;/);
  assert.match(src, /if\(!validIssueRow\(rows\[i\]\) \|\| seen\[rows\[i\]\.slug\]\) return false;/);
  assert.match(src, /Date\.parse\(rows\[i\]\.published_at\)>Date\.parse\(rows\[i-1\]\.published_at\)\) return false;/);
});
t("listIssues gates on valid index before rendering, no bare array guard", () => {
  assert.match(src, /if\(r\.error\|\|!validIssueIndex\(r\.data\)\)\{ view\.innerHTML='<p style="color:#fca5a5">Could not load issues right now/);
  assert.match(src, /var issues=r\.data;/);
  assert.doesNotMatch(src, /!Array\.isArray\(r\.data\)/);
  assert.doesNotMatch(src, /var issues=r\.data\|\|\[\];/);
  assert.ok(src.indexOf("!validIssueIndex(r.data)") < src.indexOf("issues.forEach"));
});
t("premium gate gates on valid index before slug filter, not 'not found'", () => {
  assert.match(src, /if\(idx\.error\|\|!validIssueIndex\(idx\.data\)\)\{/);
  assert.doesNotMatch(src, /!Array\.isArray\(idx\.data\)/);
  assert.ok(src.indexOf("!validIssueIndex(idx.data)") < src.indexOf("idx.data.filter"));
});
t("residual stated: no total/sentinel, numbering completeness unverifiable", () => {
  assert.match(src, /numbering completeness is\n\s+unverifiable until the RPC returns a total/);
});
console.log(`newsletter-index-row-honesty: ${n}/${n} PASS`);
