// Task/routine input bound (2026-12-28): caps before reserve/provider.
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/task-limit.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };
const { validateGoal, validateRoutinePrompt, TASK_CAPS } =
  await import(new URL("supabase/functions/_shared/task-limit.ts", root).href);

await t("in-cap traffic unchanged, boundaries exact", () => {
  assert.equal(validateGoal("Research AI breakthroughs").ok, true);
  assert.equal(validateGoal("x".repeat(TASK_CAPS.goal)).ok, true);
  assert.equal(validateGoal("  " + "x".repeat(TASK_CAPS.goal) + "  ").ok, true);
  assert.equal(validateRoutinePrompt("Daily briefing", null).ok, true);
  assert.equal(validateRoutinePrompt("x".repeat(TASK_CAPS.routinePrompt),
    "y".repeat(TASK_CAPS.chainContext)).ok, true);
});
await t("over-cap -> 413", () => {
  assert.equal(validateGoal("x".repeat(TASK_CAPS.goal + 1)).status, 413);
  assert.equal(validateRoutinePrompt("x".repeat(TASK_CAPS.routinePrompt + 1), null).status, 413);
  assert.equal(validateRoutinePrompt("ok", "y".repeat(TASK_CAPS.chainContext + 1)).status, 413);
});
await t("malformed -> 400, no crash (old goal .trim crash)", () => {
  for (const g of [undefined, null, "", "   ", 42, {}, ["x"]])
    assert.equal(validateGoal(g).status, 400, String(g));
  for (const p of [undefined, null, "", 42, {}])
    assert.equal(validateRoutinePrompt(p, null).status, 400, String(p));
  assert.equal(validateRoutinePrompt("ok", 42).status, 400);
});
await t("wiring: validated before reserve/provider in both functions", () => {
  const task = read("supabase/functions/run-agent-task/index.ts");
  assert.ok(task.indexOf("validateGoal(body.goal)") < task.indexOf("await reserveCreditsWith"));
  assert.ok(!task.includes('(body.goal || "").trim()'));
  const routines = read("supabase/functions/run-routines/index.ts");
  assert.ok(routines.indexOf("validateRoutinePrompt(routine.prompt, chainContext)")
    < routines.indexOf("await reserveCreditsWith"));
  assert.ok(routines.includes("skipped_prompt_too_long"));
});
console.log(`task-limit: ${n}/${n} PASS`);
