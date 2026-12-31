// Admin fmt count honesty (2026-12-31 q30 0336): count fields render
// only via fmtCount (non-negative integer, no coercion), signed credit
// fields only via fmtSigned; malformed payloads disclose '—' instead
// of a coerced/fractional/Infinity settled number.
// Run: node supabase/functions/_tests/node/admin-fmt-count-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const admin = readFileSync(new URL("app/admin.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("no permissive fmt remains; sites classified count vs signed", () => {
  assert.ok(!/(?<![A-Za-z])fmt\(/.test(admin), "bare fmt( gone");
  assert.ok(!admin.includes("function fmt(n)"));
  assert.ok(!admin.includes("byDivision.reduce((s, d) => s + (d.merged || 0), 0)"));
  assert.ok(!admin.includes("'+' + fmt("));
  for (const signed of ["fmtSigned(s.credits.net)", "fmtSigned(u.balance)",
    "fmtSigned(u.credits_balance)", "fmtSigned(data.new_balance)"])
    assert.ok(admin.includes(signed), signed);
  assert.equal((admin.match(/fmtSigned\(s\.credits\.net\)/g) || []).length, 2);
  for (const count of ["fmtCount(counts.total)", "fmtCount(s.users.total)",
    "fmtCount(s.credits.issued)", "fmtCount(s.credits.consumed)",
    "fmtCount(sumCounts(byDivision, 'merged'))",
    "fmtCount(sumCounts(byDivision, 'rejected'))",
    "fmtCountPlus(s.users.last_7d)", "fmtCountPlus(s.users.last_30d)"])
    assert.ok(admin.includes(count), count);
  assert.ok(admin.includes("const dripNum = v => (typeof v === 'number' && Number.isInteger(v) && v >= 0) ? v : null;"));
});

t("helper behavior re-executed via extracted functions", () => {
  const grab = name => {
    const m = admin.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n\\}`));
    assert.ok(m, `${name} present`);
    return m[0];
  };
  const { fmtCount, fmtSigned, fmtCountPlus, sumCounts } = eval(
    `(() => { ${grab("fmtCount")} ${grab("fmtSigned")} ${grab("fmtCountPlus")} ${grab("sumCounts")} return { fmtCount, fmtSigned, fmtCountPlus, sumCounts }; })()`);
  assert.equal(fmtCount(0), "0");
  assert.equal(fmtCount(42), "42");
  assert.equal(fmtCount(1500), "1.5k");
  assert.equal(fmtCount(2500000), "2.5M");
  assert.equal(fmtSigned(0), "0");
  assert.equal(fmtSigned(-42), "-42");
  assert.equal(fmtSigned(-1500), (-1500).toLocaleString());
  assert.equal(fmtSigned(1500), "1.5k");
  assert.equal(fmtCountPlus(7), "+7");
  assert.equal(fmtCountPlus(0), "+0");
  for (const bad of [NaN, Infinity, -Infinity, -1, 1.5, "42", "", true, false, null, undefined, {}, []])
    assert.equal(fmtCount(bad), "—", `fmtCount rejects ${String(bad)}`);
  for (const bad of [NaN, Infinity, -Infinity, 1.5, -1.5, "42", true, null, undefined, {}, []])
    assert.equal(fmtSigned(bad), "—", `fmtSigned rejects ${String(bad)}`);
  assert.equal(fmtCountPlus(null), "—");
  assert.equal(fmtCountPlus(-3), "—");
  assert.equal(sumCounts([], "merged"), 0);
  assert.equal(sumCounts([{ merged: 2 }, { merged: 3 }, { merged: 0 }], "merged"), 5);
  for (const rows of [[null], [{}], [{ merged: "3" }], [{ merged: -1 }],
    [{ merged: 1.5 }], [{ merged: 10 }, { merged: -5 }], ["x"]])
    assert.equal(sumCounts(rows, "merged"), null, `sumCounts rejects ${JSON.stringify(rows)}`);
});

console.log(`admin-fmt-count-honesty: ${n}/${n} PASS`);
