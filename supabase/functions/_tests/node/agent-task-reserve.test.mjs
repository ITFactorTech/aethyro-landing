// Run-agent-task partial reserve/settle (2026-12-28): hold pre-spend,
// settle actual, full-release on failure; solo behavior unchanged.
// Run: node supabase/functions/_tests/node/agent-task-reserve.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };
const src = read("supabase/functions/run-agent-task/index.ts");

await t("G1 reserve before task record + provider spend, partial, reason agent_task", () => {
  assert.ok(src.indexOf("reserveCreditsWith") < src.indexOf('from("agent_tasks")'));
  assert.ok(src.indexOf("reserveCreditsWith") < src.indexOf("runWithOpenAIFailover({"));
  assert.match(src, /amount: ceiling, reason: "agent_task"/);
  assert.match(src, /\{ allowPartial: true \}\)/);
  assert.match(src, /providerCalls = 1 \+ MAX_STEPS \* STEP_MAX_TOOLS \+ 1/);
  assert.match(src, /ceilingOutput = 1500 \+ MAX_STEPS \* STEP_MAX_TOOLS \* STEP_MAX_TOK \+ 4000/);
  assert.doesNotMatch(src, /chargeCreditsWith/);
});
await t("G1 insufficient -> 402 gate shape; RPC error -> 503 fail-closed", () => {
  assert.match(src, /reservation\.insufficient\) \{\s+return new Response\(JSON\.stringify\(\{\s+error: `Insufficient credits/);
  assert.match(src, /status: 402/);
  assert.match(src, /credit reserve unavailable"\)[\s\S]{0,200}status: 503/);
});
await t("G1 settle actual cost; failed task settles 0 (full release)", () => {
  assert.match(src, /const cost = taskFailed \? 0 : calcCredits/);
  assert.match(src, /settleReservationWith\(supaAdmin, reservation, \{[\s\S]*?\}, cost\);/);
  assert.match(src, /metadata: \{ providers: \[\.\.\.servedBy\][\s\S]*?task_id: taskId \}/);
});
await t("G1 task-record insert failure full-releases hold", () => {
  assert.match(src, /if \(taskErr\) \{\s+\/\/ No spend happened: full-release the hold/);
  assert.match(src, /metadata: \{ failed: true \},\s+\}, 0\);/);
});
console.log(`agent-task-reserve ${n}/${n} PASS`);
