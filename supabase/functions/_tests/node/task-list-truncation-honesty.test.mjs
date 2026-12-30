// Task-list truncation honesty (2026-12-30 q30): loadTasks fetched
// .limit(10) and rendered the newest rows as the whole list, older
// tasks silently unreachable (badge/polling likewise scoped to 10).
// Malformed data read as valid empty ("No tasks yet"), and a thrown
// await left the panel stuck on "Loading…". Fetch a sentinel row,
// disclose truncation only when it exists, and route
// error/non-array/thrown to couldn't-load.
// Run: node supabase/functions/_tests/node/task-list-truncation-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const html = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };
const s = html.slice(html.indexOf("var taskPollTimer"), html.indexOf("async function uploadDocument"));

t("sentinel row fetched, displayed set capped at 10", () => {
  assert.match(s, /var TASK_LIST_LIMIT=10;/);
  assert.match(s, /from\('agent_tasks'\)\.select\('id,goal,status,result,credits_used,created_at'\)\.order\('created_at',\{ascending:false\}\)\.limit\(TASK_LIST_LIMIT \+ 1\)/);
  assert.doesNotMatch(s, /\.limit\(10\)/);
  assert.match(s, /var tasks=r\.data\.slice\(0,TASK_LIST_LIMIT\);/);
  assert.match(s, /tasks\.forEach\(function\(task\)\{/);
});
t("truncation disclosed only when sentinel present, no total claimed", () => {
  assert.match(s, /var tasksTruncated=r\.data\.length>TASK_LIST_LIMIT;/);
  assert.match(s, /if\(tasksTruncated\)\{/);
  assert.match(s, /'Showing your '\+TASK_LIST_LIMIT\+' most recent tasks — older ones exist but aren\\'t shown here\.'/);
});
t("error/non-array/thrown is couldn't-load, never false-empty", () => {
  assert.match(s, /catch\(e\)\{ r=\{error:e\}; \}/);
  assert.match(s, /if\(r\.error\|\|!Array\.isArray\(r\.data\)\)\{/);
  assert.doesNotMatch(s, /if\(!r\.data\|\|!r\.data\.length\)/);
  const gateAt = s.indexOf("if(r.error||!Array.isArray(r.data)){");
  const emptyAt = s.indexOf("No tasks yet", gateAt);
  assert.ok(emptyAt > gateAt, "explicit empty branch after error gate");
  assert.match(s, /if\(!r\.data\.length\)\{/);
});
t("running badge/polling scoped to displayed set, poll reschedule kept", () => {
  assert.match(s, /var hasRunning=tasks\.some\(/);
  assert.match(s, /if\(hasRunning\)\{ clearTimeout\(taskPollTimer\); taskPollTimer=setTimeout\(loadTasks,5000\); \}/);
});
console.log(`${n}/${n} PASS`);
