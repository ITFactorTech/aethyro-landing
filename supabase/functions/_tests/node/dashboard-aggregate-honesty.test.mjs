// Dashboard aggregate honesty (2026-12-30): a 20-row ledger sample must
// not be labelled a lifetime total, and row-capped aggregate sums must
// present as floors, not exact undercounts.
// Run: node supabase/functions/_tests/node/dashboard-aggregate-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const src = readFileSync(new URL("app/dashboard.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("recent-spend sub-label states its 20-row basis, never 'credits total'", () => {
  assert.match(src, /credits spent in last '\+ledger\.length\+' transactions/);
  assert.doesNotMatch(src, /credits total'/);
});
t("aggregate queries are explicitly capped and recency-ordered", () => {
  const caps = src.match(/\.order\('created_at',\{ascending:false\}\)\.limit\(AGG_LIMIT \+ 1\)/g) || [];
  assert.equal(caps.length, 4);
});
t("month spend at cap is a floor", () => {
  assert.match(src, /monthTruncated \? '≥' : ''/);
});
t("sparkline and referral totals at cap say 'at least'", () => {
  assert.match(src, /sparkTruncated\?'at least ':''/);
  assert.match(src, /refBonusTruncated\?'at least \+':'\+'/);
});
t("model mix at cap discloses its basis", () => {
  assert.match(src, /mixTruncated \? '<p class="muted"[^>]*>Based on your most recent 1,000 usage rows\.<\/p>'/);
});
console.log(`${n}/${n} PASS`);
