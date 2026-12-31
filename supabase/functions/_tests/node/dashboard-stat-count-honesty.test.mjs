// Dashboard stat count honesty (2026-12-31 q30 0036): loadIntelStats
// displays a total only from an error-free exact-count reply whose
// count is a non-negative integer; NaN/Infinity/negative/fractional,
// error-bearing, or nullish replies — and a rejected query — disclose
// unknown ('—') instead of a settled total, and tab binding still runs.
// Run: node supabase/functions/_tests/node/dashboard-stat-count-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const chat = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("statCount accepts 0 and positive integers, rejects the rest", () => {
  const m = chat.match(/function statCount\(res\)\{[\s\S]*?\n  \}/);
  assert.ok(m, "statCount present");
  const statCount = new Function(`${m[0]}; return statCount;`)();
  assert.equal(statCount({ count: 0, error: null }), 0); // 0 is known
  assert.equal(statCount({ count: 42, error: null }), 42);
  for (const bad of [NaN, Infinity, -Infinity, -1, 1.5, "3", null, undefined, {}, []])
    assert.equal(statCount({ count: bad, error: null }), null, `rejects ${String(bad)}`);
  assert.equal(statCount({ count: 5, error: { message: "x" } }), null);
  assert.equal(statCount(null), null);
  assert.equal(statCount(undefined), null);
  assert.equal(statCount({}), null);
});

t("all four stats render through statCount; old typeof-number lines gone", () => {
  assert.match(chat, /var counts=results\?results\.map\(statCount\):\[null,null,null,null\];/);
  for (const [id, i] of [["statTasks", 0], ["statDocs", 1], ["statRoutines", 2], ["statMems", 3]])
    assert.ok(chat.includes(`$('${id}').textContent=counts[${i}]===null?'—':counts[${i}];`), id);
  assert.ok(!chat.includes("typeof t.count==='number'"));
  assert.ok(!chat.includes("typeof d.count==='number'"));
  assert.ok(!chat.includes("typeof r.count==='number'"));
  assert.ok(!chat.includes("typeof m.count==='number'"));
});

t("rejected query discloses unknown and tab binding is outside the try", () => {
  const fn = chat.match(/async function loadIntelStats\(\)\{[\s\S]*?\n  \}\n/);
  assert.ok(fn, "loadIntelStats present");
  assert.match(fn[0], /try\{[\s\S]*?await Promise\.all\(\[[\s\S]*?\]\);[\s\S]*?\}catch\(e\)\{ results=null; \}/);
  const catchAt = fn[0].indexOf("catch(e)");
  const bindAt = fn[0].indexOf("clickable stats");
  assert.ok(catchAt !== -1 && bindAt > catchAt, "binding after catch");
});

console.log(`dashboard-stat-count-honesty: ${n}/${n} PASS`);
