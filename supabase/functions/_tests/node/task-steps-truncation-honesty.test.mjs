// Task steps truncation honesty (2026-12-30 q30): the steps fetch was
// unbounded, so the server row cap could silently hide steps while the
// list read as complete; a thrown fetch left the button disabled at
// "Loading…" and null data read as "No steps recorded yet". Exact
// count + sentinel limit; truncated or unverifiable completeness is
// disclosed, error/non-array is unknown not empty.
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/task-steps-truncation-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };
const src = read("app/chat.html");

await t("no unbounded agent_task_steps select or null-data fallback remains", () => {
  assert.ok(!src.includes("select('step_index,description,status,result,tool_calls').eq"),
    "unbounded agent_task_steps select still present");
  assert.ok(!src.includes("if(!sr.data||!sr.data.length)"), "null-data fallback still present");
});
await t("exact-count, eq, asc order, sentinel limit above server MAX_STEPS", () => {
  assert.match(src, /var TASK_STEPS_LIMIT=100;/);
  assert.match(src, /from\('agent_task_steps'\)\.select\('step_index,description,status,result,tool_calls',\{count:'exact'\}\)\.eq\('task_id',task\.id\)\.order\('step_index',\{ascending:true\}\)\.limit\(TASK_STEPS_LIMIT \+ 1\)/);
  assert.match(src, /var shownSteps=sr\.data\.slice\(0,TASK_STEPS_LIMIT\);/);
});
await t("thrown fetch is caught and button re-enabled", () => {
  assert.match(src, /try\{ sr=await supabase\.from\('agent_task_steps'\)/);
  assert.match(src, /catch\(e\)\{ sr=\{error:e\}; \}/);
  assert.match(src, /stepsBtn\.disabled=false;/);
});
await t("error or non-array data is unknown, not no steps", () => {
  assert.match(src, /if\(sr\.error\|\|!Array\.isArray\(sr\.data\)\)\{ stepsBtn\.textContent='Steps'; showToast\('Couldn\\'t load steps — try again','err'\); return; \}/);
  assert.match(src, /if\(!sr\.data\.length\)\{ stepsBtn\.textContent='Steps'; showToast\('No steps recorded yet','ok'\); return; \}/);
});
await t("exact count is truncation authority and disclosures render", () => {
  assert.match(src, /var stepTotal=statCount\(sr\);/); // 0106: validated total
  assert.match(src, /var stepsTruncated=\(stepTotal!==null&&stepTotal>shownSteps\.length\);/);
  assert.match(src, /Showing '\+shownSteps\.length\+' of '\+stepTotal\+' steps/);
  assert.match(src, /else if\(stepTotal===null\)/);
  assert.match(src, /verify this step list is complete/);
});
console.log(`PASS ${n}/${n}`);
