// Dashboard count honesty (2026-12-31 q30 0236): convCount and
// refCount display a total only via statCount (error-free finite
// non-negative integer); malformed/error/nullish replies disclose
// unknown ('—') instead of a settled total.
// Run: node supabase/functions/_tests/node/dashboard-count-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const dash = readFileSync(new URL("app/dashboard.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("both counts render through statCount; old raw lines gone", () => {
  assert.ok(dash.includes("var convCountKnown = statCount(convRes);"));
  assert.ok(dash.includes("$('convCount').textContent = convCountKnown === null ? '—' : convCountKnown.toLocaleString();"));
  assert.ok(dash.includes("var refCountKnown = statCount(refEventsRes);"));
  assert.ok(dash.includes("$('refCount').textContent = refCountKnown === null ? '—' : refCountKnown.toLocaleString();"));
  assert.ok(!dash.includes("convRes.count.toLocaleString()"));
  assert.ok(!dash.includes("refEventsRes.count.toLocaleString()"));
});

t("validator behavior re-executed via extracted statCount", () => {
  const m = dash.match(/function statCount\(res\)\{[\s\S]*?\n      \}/);
  assert.ok(m, "statCount present");
  const statCount = eval(`(${m[0]})`);
  assert.equal(statCount({ count: 0, error: null }), 0);
  assert.equal(statCount({ count: 42, error: null }), 42);
  for (const bad of [NaN, Infinity, -Infinity, -1, 1.5, "3", null, undefined, {}, []])
    assert.equal(statCount({ count: bad, error: null }), null, `rejects ${String(bad)}`);
  assert.equal(statCount({ count: 5, error: { message: "x" } }), null);
  assert.equal(statCount(null), null);
  assert.equal(statCount(undefined), null);
  assert.equal(statCount({}), null);
});

console.log(`dashboard-count-honesty: ${n}/${n} PASS`);
