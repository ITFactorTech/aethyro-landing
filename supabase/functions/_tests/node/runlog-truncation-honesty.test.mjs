// Run-log truncation honesty (2026-12-30 q30): loadRoutines fetched
// one shared .limit(200) routine_run_log window across up to 20
// routines; a busy routine could consume it and starve others into a
// false "No run history yet." (and a missing skip badge). Malformed
// data threw on .forEach and a thrown await was uncaught, stranding
// the panel on "Loading…". Fetch a sentinel row, disclose possible
// older runs only where truncation can hide them (<5 grouped rows;
// 5 grouped rows are the true newest 5), and route
// error/non-array/thrown to runLogFailed.
// Run: node supabase/functions/_tests/node/runlog-truncation-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const html = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };
const s = html.slice(html.indexOf("async function loadRoutines"), html.indexOf("async function loadCommunityRoutines"));

t("sentinel row fetched, grouped set capped at 200", () => {
  assert.match(s, /var RUN_LOG_LIMIT=200;/);
  assert.match(s, /from\('routine_run_log'\)\.select\('routine_id,status,detail,ran_at'\)\.in\('routine_id',routineIds\)\.order\('ran_at',\{ascending:false\}\)\.limit\(RUN_LOG_LIMIT \+ 1\)/);
  assert.doesNotMatch(s, /\.limit\(200\)/);
  assert.match(s, /logRes\.data\.slice\(0,RUN_LOG_LIMIT\)\.forEach/);
  assert.match(s, /runLogByRoutine\[row\.routine_id\]\.length<5/);
});
t("truncation flagged only when sentinel present", () => {
  assert.match(s, /var runLogTruncated=false;/);
  assert.match(s, /runLogTruncated=logRes\.data\.length>RUN_LOG_LIMIT;/);
});
t("error/non-array/thrown is runLogFailed, never false-empty or stuck", () => {
  assert.match(s, /catch\(e\)\{ logRes=\{data:null,error:e\}; \}/);
  assert.match(s, /if\(logRes\.error\|\|!Array\.isArray\(logRes\.data\)\) runLogFailed=true;/);
  assert.doesNotMatch(s, /\(logRes\.data\|\|\[\]\)/);
});
t("starved routine never claims no history; disclosure scoped to <5 rows", () => {
  assert.match(s, /var runLogMayHaveOlder=runLogTruncated&&runLog\.length<5;/);
  assert.match(s, /runLogMayHaveOlder\?'No recent runs in the window loaded here — older runs may exist\.':'No run history yet\.'/);
  assert.match(s, /runLogMayHaveOlder\?'<div[^']*>Older runs may exist beyond the recent window loaded here\.<\/div>':''/);
  // Failed load outranks truncation wording in the empty branch.
  assert.ok(s.indexOf("runLogFailed?'Couldn") < s.indexOf("runLogMayHaveOlder?'No recent runs"));
});
console.log(`${n}/${n} PASS`);
