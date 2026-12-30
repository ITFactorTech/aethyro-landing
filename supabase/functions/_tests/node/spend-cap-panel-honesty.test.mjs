// Spend-cap panel honesty (2026-12-30): unknown month spend must not
// render a 0% progress bar, cap=0 (valid, already reached) must not
// produce NaN%, and a limit(1000)-truncated spend sum must read "≥X"
// in this panel like the stat card, not as an exact figure.
// Run: node supabase/functions/_tests/node/spend-cap-panel-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const src = readFileSync(new URL("app/dashboard.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("spend label discloses truncation floor, dash when unknown", () => {
  assert.match(src, /var spendLabel = monthSpendKnown \? \(\(monthDebitsRes\.data\.length>=1000 \? '≥' : ''\)\+monthSpend\.toLocaleString\(\)\) : '—';/);
});
t("pct is null when spend unknown, 100 at cap 0, never 0/0", () => {
  assert.match(src, /var pct = !monthSpendKnown \? null : \(cap===0 \? 100 : Math\.min\(100, Math\.round\(\(monthSpend \/ cap\) \* 100\)\)\);/);
  assert.doesNotMatch(src, /monthSpendKnown \? Math\.min\(100, Math\.round\(\(monthSpend \/ cap\) \* 100\)\) : 0/);
});
t("unknown spend renders empty track plus couldn't-load note", () => {
  assert.match(src, /pct===null/);
  assert.match(src, /Usage couldn\\'t load — reload to check\./);
});
t("both branches use spendLabel, no exact truncated sum", () => {
  assert.match(src, /'\+spendLabel\+' \/ '\+cap\.toLocaleString\(\)\+' credits used this month/);
  assert.match(src, /No cap set — '\+spendLabel\+' credits used this month\./);
});
t("pct arithmetic sanity: cap0 reached, normal ratio capped", () => {
  const pct = (known, spend, cap) => !known ? null : (cap===0 ? 100 : Math.min(100, Math.round((spend/cap)*100)));
  assert.equal(pct(true, 0, 0), 100);
  assert.equal(pct(false, 0, 200), null);
  assert.equal(pct(true, 50, 200), 25);
  assert.equal(pct(true, 500, 200), 100);
});
console.log(`${n}/${n} PASS`);
