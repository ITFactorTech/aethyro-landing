// Step/spark count honesty (2026-12-31 q30 0106): task-step and
// memory-sparkline totals are known only via statCount (error-free
// non-negative integer) and never below the rows actually shown;
// malformed/inconsistent counts take the unknown-disclosure path, and
// a rejected/nullish sparkline reply discloses couldn't-load instead
// of leaving the "no memory activity yet" placeholder standing.
// Run: node supabase/functions/_tests/node/step-spark-count-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const chat = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("both totals route through statCount; old typeof-number lines gone", () => {
  assert.ok(chat.includes("var stepTotal=statCount(sr);"));
  assert.ok(chat.includes("var sparkTotal=statCount(gr);"));
  assert.ok(!chat.includes("typeof sr.count==='number'"));
  assert.ok(!chat.includes("typeof gr.count==='number'"));
});

t("total below rows shown is inconsistent and nulled at both sites", () => {
  assert.ok(chat.includes("if(stepTotal!==null&&stepTotal<shownSteps.length) stepTotal=null;"));
  assert.ok(chat.includes("if(sparkTotal!==null&&sparkTotal<rows.length) sparkTotal=null;"));
  // unknown paths the nulled totals fall into still exist
  assert.ok(chat.includes("Couldn\\'t verify this step list is complete."));
  assert.ok(chat.includes("memory activity — total unavailable"));
});

t("validator behavior for these totals' inputs", () => {
  const m = chat.match(/function statCount\(res\)\{[\s\S]*?\n  \}/);
  assert.ok(m, "statCount present");
  const statCount = new Function(`${m[0]}; return statCount;`)();
  assert.equal(statCount({ count: 0, error: null }), 0);
  assert.equal(statCount({ count: 101, error: null }), 101);
  for (const bad of [NaN, Infinity, -Infinity, -1, 1.5, "3", null, undefined])
    assert.equal(statCount({ count: bad, error: null }), null, `rejects ${String(bad)}`);
  assert.equal(statCount({ count: 5, error: { message: "x" } }), null);
  assert.equal(statCount(null), null);
});

t("sparkline rejection/nullish discloses couldn't-load", () => {
  assert.match(chat, /try\{ gr=await supabase\.from\('memory_embeddings'\)[\s\S]*?\}\s*catch\(e\)\{ gr=\{error:e\}; \}/);
  assert.ok(chat.includes("if(!gr||gr.error||!Array.isArray(gr.data)){ $('memSparkEmpty').textContent=\"couldn't load memory activity\"; return; }"));
});

console.log(`step-spark-count-honesty: ${n}/${n} PASS`);
