// Admin revenue/avg honesty (2026-12-31 q30 0436): revenue renders
// only via fmtRevenue (integer dollars >= 0, no Number() coercion),
// avg_per_user only via fmtAvg (finite >= 0, at most one decimal, per
// get_admin_stats round(...,1)); malformed payloads disclose '—'
// instead of coerced/raw settled money or average.
// Run: node supabase/functions/_tests/node/admin-revenue-avg-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const admin = readFileSync(new URL("app/admin.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("no coercion/raw render remains; all three sites use helpers", () => {
  for (const gone of ["Number(s.revenue)", "s.messages.avg_per_user ?? '—'"])
    assert.ok(!admin.includes(gone), `gone: ${gone}`);
  assert.equal((admin.match(/fmtRevenue\(s\.revenue\)/g) || []).length, 2);
  assert.ok(admin.includes("fmtAvg(s.messages.avg_per_user)"));
});

t("helper behavior re-executed via extracted functions", () => {
  const grab = name => {
    const m = admin.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n\\}`));
    assert.ok(m, `${name} present`);
    return m[0];
  };
  const { fmtRevenue, fmtAvg } = eval(
    `(() => { ${grab("fmtRevenue")} ${grab("fmtAvg")} return { fmtRevenue, fmtAvg }; })()`);
  for (const [v, want] of [[0, "$0"], [4, "$4"], [14, "$14"], [1234, "$1234"]])
    assert.equal(fmtRevenue(v), want, `revenue ${v}`);
  for (const bad of ["12", "", true, false, [], [12], {}, null, undefined,
    NaN, Infinity, -Infinity, -1, 4.5])
    assert.equal(fmtRevenue(bad), "—", `fmtRevenue rejects ${String(bad)}`);
  for (const [v, want] of [[0, "0"], [2, "2"], [2.3, "2.3"], [12.7, "12.7"]])
    assert.equal(fmtAvg(v), want, `avg ${v}`);
  for (const bad of ["2.3", "", true, false, {}, [], null, undefined,
    NaN, Infinity, -Infinity, -0.1, 1.05, 2.34])
    assert.equal(fmtAvg(bad), "—", `fmtAvg rejects ${String(bad)}`);
});

console.log(`admin-revenue-avg-honesty: ${n}/${n} PASS`);
