// API-key count honesty (2026-12-31 q30 0136): keyTotal is known only
// as a finite non-negative integer never below the keys actually shown;
// malformed/inconsistent counts take the unknown-completeness disclosure
// instead of rendering as a real total or a settled complete list, and a
// nullish reply discloses couldn't-load instead of throwing.
// Run: node supabase/functions/_tests/node/api-key-count-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const dash = readFileSync(new URL("app/dashboard.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("validated count; old typeof-number-only line gone", () => {
  assert.ok(dash.includes("var keyTotal = (typeof r.count === 'number' && isFinite(r.count) && Math.floor(r.count) === r.count && r.count >= 0) ? r.count : null;"));
  assert.ok(!dash.includes("var keyTotal = (typeof r.count === 'number') ? r.count : null;"));
});

t("total below keys shown is inconsistent and nulled; unknown path exists", () => {
  assert.ok(dash.includes("if(keyTotal !== null && keyTotal < shownKeys.length) keyTotal = null;"));
  assert.ok(dash.includes("else if(keyTotal === null)"));
  assert.ok(dash.includes("verify this list is complete"));
});

t("validator behavior re-executed", () => {
  const m = dash.match(/var keyTotal = \(typeof r\.count[\s\S]*?: null;/);
  assert.ok(m, "keyTotal validator present");
  const evalTotal = (count, shown) => {
    const r = { count }; const shownKeys = { length: shown };
    let keyTotal = eval(m[0].replace("var keyTotal = ", "").replace(/;$/, ""));
    if (keyTotal !== null && keyTotal < shownKeys.length) keyTotal = null;
    return keyTotal;
  };
  assert.equal(evalTotal(0, 0), 0);
  assert.equal(evalTotal(101, 100), 101);
  for (const bad of [NaN, Infinity, -Infinity, -1, 1.5, "3", null, undefined])
    assert.equal(evalTotal(bad, 0), null, `rejects ${String(bad)}`);
  assert.equal(evalTotal(2, 3), null, "total below shown");
  assert.equal(evalTotal(0, 1), null, "zero with keys shown");
});

t("nullish reply discloses couldn't-load", () => {
  assert.ok(dash.includes("if(!r || r.error || !Array.isArray(r.data)){ body.innerHTML = '<p class=\"muted\" style=\"font-size:.78rem\">Could not load API keys.</p>'; return; }"));
});

console.log(`api-key-count-honesty: ${n}/${n} PASS`);
