// Routine-scan truncation honesty (2026-12-30 18:36): the due scan
// fetches a sentinel row so exactly ROUTINE_SCAN_LIMIT due defers
// nothing (no false backlog warn), the sentinel is never claimed/run/
// billed, and the response discloses a real deferred backlog.
// Run: node supabase/functions/_tests/node/routine-scan-truncation-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const src = readFileSync(new URL("supabase/functions/run-routines/index.ts", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("due scan fetches sentinel, no bare limit", () => {
  assert.equal((src.match(/\.limit\(ROUTINE_SCAN_LIMIT \+ 1\)/g) || []).length, 1);
  assert.doesNotMatch(src, /\.limit\(ROUTINE_SCAN_LIMIT\)/);
});
t("deferred only when sentinel exists; exactly-at-cap is not deferred", () => {
  assert.match(src, /const scanDeferred = !singleRoutineId && \(routines\?\.\length \?\? 0\) > ROUTINE_SCAN_LIMIT;/);
  assert.doesNotMatch(src, /routines\.length === ROUTINE_SCAN_LIMIT/);
  assert.doesNotMatch(src, /scan page full/);
});
t("sentinel sliced off before the loop, never claimed/run/billed", () => {
  assert.match(src, /const dueRoutines = scanDeferred \? routines!\.slice\(0, ROUTINE_SCAN_LIMIT\) : \(routines \?\? \[\]\);/);
  assert.match(src, /for \(const routine of dueRoutines\) \{/);
  assert.doesNotMatch(src, /for \(const routine of routines\)/);
  const sliceAt = src.indexOf("routines!.slice(0, ROUTINE_SCAN_LIMIT)");
  const claimAt = src.indexOf("claimQ.select(\"id\")");
  assert.ok(sliceAt > 0 && sliceAt < claimAt);
});
t("warn only on real deferral", () => {
  assert.match(src, /if \(scanDeferred\) \{\n\s+console\.warn\("run-routines: due backlog deferred to next tick"\);/);
});
t("response discloses deferred on empty and final paths", () => {
  assert.match(src, /JSON\.stringify\(\{ ran: 0, deferred: false \}\)/);
  assert.match(src, /JSON\.stringify\(\{ ran: results\.length, deferred: scanDeferred, results \}\)/);
});
t("scan error still fails loud 503, never ran:0", () => {
  assert.match(src, /error: "routine scan failed" \}\), \{\n\s+status: 503/);
});
console.log(`${n}/${n} PASS`);
