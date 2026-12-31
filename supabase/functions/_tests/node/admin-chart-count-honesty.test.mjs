// Admin chart count honesty (2026-12-31 q30 0306): 30-day chart
// totals and sparklines use only dailyCounts-validated rows (unique
// string dates, finite non-negative integer counts); malformed rows
// disclose unknown instead of a coerced/masked settled total.
// Run: node supabase/functions/_tests/node/admin-chart-count-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const admin = readFileSync(new URL("app/admin.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("totals and sparkline gated via dailyCounts; old coercion gone", () => {
  assert.ok(admin.includes("const signupsDaily = dailyCounts(s.signups_by_day);"));
  assert.ok(admin.includes("const msgsDaily    = dailyCounts(s.messages_by_day);"));
  assert.ok(admin.includes("`${signupsDaily ? signupsDaily.total : '—'} signups in last 30 days`"));
  assert.ok(admin.includes("`${msgsDaily ? msgsDaily.total : '—'} user messages in last 30 days`"));
  assert.ok(admin.includes("const daily = dailyCounts(data);"));
  assert.ok(!admin.includes("a + +d.count"));
  assert.ok(!admin.includes("map[d.date] = +d.count"));
});

t("validator behavior re-executed via extracted dailyCounts", () => {
  const m = admin.match(/function dailyCounts\(data\) \{[\s\S]*?\n\}/);
  assert.ok(m, "dailyCounts present");
  const dailyCounts = eval(`(${m[0]})`);
  assert.deepEqual(dailyCounts([]), { map: {}, total: 0 });
  assert.deepEqual(
    dailyCounts([{ date: "2026-12-30", count: 0 }, { date: "2026-12-31", count: 42 }]),
    { map: { "2026-12-30": 0, "2026-12-31": 42 }, total: 42 });
  for (const bad of [NaN, Infinity, -Infinity, -1, 1.5, "3", null, undefined, {}, []])
    assert.equal(dailyCounts([{ date: "2026-12-31", count: bad }]), null, `rejects count ${String(bad)}`);
  assert.equal(dailyCounts(null), null);
  assert.equal(dailyCounts(undefined), null);
  assert.equal(dailyCounts({}), null);
  assert.equal(dailyCounts("2026-12-31"), null);
  assert.equal(dailyCounts([null]), null);
  assert.equal(dailyCounts([{ date: 20261231, count: 1 }]), null);
  assert.equal(dailyCounts([{ count: 1 }]), null);
  assert.equal(dailyCounts([
    { date: "2026-12-31", count: 1 }, { date: "2026-12-31", count: 2 }]), null);
});

console.log(`admin-chart-count-honesty: ${n}/${n} PASS`);
