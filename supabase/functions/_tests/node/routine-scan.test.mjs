// Run-routines due-scan bound (2026-12-29): oldest-first page instead
// of unordered select("*") (max-rows truncation starvation + unbounded
// serial loop past wall clock after claims advance next_run_at), and
// scan errors fail loud instead of masquerading as {ran:0}.
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/routine-scan.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ROUTINE_SCAN_COLUMNS, ROUTINE_SCAN_LIMIT }
  from "../../_shared/routine-scan.ts";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };

const src = read("supabase/functions/run-routines/index.ts");

await t("limit bounded and columns explicit, no star", () => {
  assert.equal(ROUTINE_SCAN_LIMIT, 20);
  assert.ok(!ROUTINE_SCAN_COLUMNS.includes("*"));
  assert.doesNotMatch(src, /\.from\("user_routines"\)\s*\n\s*\.select\("\*"\)/);
  assert.match(src, /\.select\(ROUTINE_SCAN_COLUMNS\)/);
});

await t("columns cover every routine.* field the executor reads", () => {
  const fields = new Set([...src.matchAll(/\broutine\.([a-z_]+)/g)].map(m => m[1]));
  assert.ok(fields.size >= 8, [...fields].join(","));
  const cols = new Set(ROUTINE_SCAN_COLUMNS.split(","));
  for (const f of fields) assert.ok(cols.has(f), `missing column ${f}`);
});

await t("order+limit only on the due scan, oldest first, nulls first", () => {
  const scanAt = src.indexOf("if (!singleRoutineId) {\n    query = query");
  const orderAt = src.indexOf('.order("next_run_at", { ascending: true, nullsFirst: true })');
  const tieAt = src.indexOf('.order("created_at", { ascending: true })');
  const limitAt = src.indexOf(".limit(ROUTINE_SCAN_LIMIT + 1)");
  const singleAt = src.indexOf("if (singleRoutineId) query = query.eq(\"id\", singleRoutineId);");
  assert.ok(scanAt > 0 && scanAt < orderAt && orderAt < tieAt && tieAt < limitAt);
  assert.ok(limitAt < singleAt);
  // Exactly one limit in the scan block: explicit single run stays eq-id only.
  assert.equal((src.match(/\.limit\(ROUTINE_SCAN_LIMIT \+ 1\)/g) ?? []).length, 1);
});

await t("scan error fails loud 503 before any claim; empty stays ran:0", () => {
  const errAt = src.indexOf('error: "routine scan failed"');
  const claimAt = src.indexOf("claimQ.select(\"id\")");
  assert.ok(errAt > 0 && errAt < claimAt);
  assert.match(src, /routine scan failed" \}\), \{\n\s+status: 503/);
  assert.doesNotMatch(src, /if \(error \|\| !routines\?\.\length\)/);
  assert.match(src, /if \(!dueRoutines\.length\) \{\n\s+return new Response\(JSON\.stringify\(\{ ran: 0, deferred: false \}\)/);
  assert.match(src, /const scanDeferred = !singleRoutineId && \(routines\?\.\length \?\? 0\) > ROUTINE_SCAN_LIMIT;/);
});
console.log(`PASS ${n}/${n}`);
