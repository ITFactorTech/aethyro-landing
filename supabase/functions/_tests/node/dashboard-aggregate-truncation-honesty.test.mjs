// Dashboard aggregate truncation honesty (2026-12-30 18:06): the four
// 1,000-row aggregates fetch a sentinel row so exactly 1,000 rows stays
// exact (no false floor), sums exclude the sentinel, and a truncated
// sparkline discloses older-day undercount.
// Run: node supabase/functions/_tests/node/dashboard-aggregate-truncation-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const src = readFileSync(new URL("app/dashboard.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("all four aggregates fetch AGG_LIMIT+1 sentinel, none bare limit(1000)", () => {
  assert.match(src, /var AGG_LIMIT=1000;/);
  assert.equal((src.match(/\.limit\(AGG_LIMIT \+ 1\)/g) || []).length, 4);
  assert.doesNotMatch(src, /\.limit\(1000\)/);
});
t("truncated only when sentinel exists; rows sliced to cap", () => {
  assert.match(src, /function aggRows\(res\)\{ return \(!res\.error && Array\.isArray\(res\.data\)\) \? res\.data\.slice\(0, AGG_LIMIT\) : null; \}/);
  assert.match(src, /function aggTruncated\(res\)\{ return !res\.error && Array\.isArray\(res\.data\) && res\.data\.length > AGG_LIMIT; \}/);
  assert.doesNotMatch(src, />=1000/);
});
t("each aggregate derives rows+truncated from its own result", () => {
  for (const [rows, trunc, res] of [
    ["monthRows", "monthTruncated", "monthDebitsRes"],
    ["sparkAllRows", "sparkTruncated", "sparkRes"],
    ["mixAllRows", "mixTruncated", "modelMixRes"],
    ["refBonusRows", "refBonusTruncated", "refBonusRes"],
  ]) {
    assert.match(src, new RegExp(`var ${rows} = aggRows\\(${res}\\), ${trunc} = aggTruncated\\(${res}\\);`));
  }
});
t("sums use sliced rows, floor wording gated on truncated flags", () => {
  assert.match(src, /monthRows\.reduce/);
  assert.match(src, /refBonusRows\.reduce/);
  assert.match(src, /monthTruncated \? '≥' : ''/);
  assert.match(src, /sparkTruncated\?'at least ':''/);
  assert.match(src, /refBonusTruncated\?'at least \+':'\+'/);
  assert.match(src, /mixTruncated \? '<p class="muted"/);
});
t("truncated sparkline discloses older-day undercount", () => {
  assert.match(src, /sparkTruncated\?' — older days may be undercounted':''/);
});
t("error/non-array stays unknown, never zero", () => {
  assert.match(src, /var monthSpendKnown = monthRows !== null;/);
  assert.match(src, /if\(refBonusRows === null\)\{ \$\('refCredits'\)\.textContent = '—'; \}/);
});
console.log(`${n}/${n} PASS`);
