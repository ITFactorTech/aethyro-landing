// get_testimonials bounded rows (2026-12-28): cap 200, submitted
// queue never cut behind decided history, pending excluded only on
// NULL status, junk status raises, truncation reported honestly.
// Static checks (no live DB in this suite).
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/testimonials-bound.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };
const mig = read("supabase/migrations/20261228000012_get_testimonials_bounded.sql");

await t("same signature/return/grants, admin-gated", () => {
  assert.match(mig, /CREATE OR REPLACE FUNCTION public\.get_testimonials\(p_status text DEFAULT NULL\)\nRETURNS jsonb/);
  assert.match(mig, /IF NOT public\.is_admin\(\) THEN/);
  assert.match(mig, /REVOKE EXECUTE ON FUNCTION public\.get_testimonials\(text\) FROM PUBLIC, anon/);
  assert.match(mig, /GRANT EXECUTE ON FUNCTION public\.get_testimonials\(text\) TO authenticated/);
});
await t("junk p_status raises before the row query; allowlist = CHECK values", () => {
  assert.match(mig, /p_status NOT IN \('pending', 'submitted', 'approved', 'rejected', 'published'\)/);
  assert.ok(mig.indexOf("Unknown testimonial status") < mig.indexOf("WITH capped"));
});
await t("cap: fetch limit+1, return limit, truncated flag honest", () => {
  assert.match(mig, /c_limit CONSTANT int := 200/);
  assert.match(mig, /LIMIT c_limit \+ 1/);
  assert.match(mig, /FILTER \(WHERE rn <= c_limit\)/);
  assert.match(mig, /'truncated', v_fetched > c_limit/);
  assert.match(mig, /'row_limit', c_limit/);
});
await t("priority order: submitted oldest-first, then pending, then decided newest", () => {
  assert.match(mig, /CASE t\.status WHEN 'submitted' THEN 0 WHEN 'pending' THEN 1 ELSE 2 END/);
  assert.match(mig, /CASE WHEN t\.status = 'submitted' THEN t\.submitted_at END ASC NULLS LAST/);
  assert.match(mig, /t\.requested_at DESC/);
});
await t("pending excluded only when p_status NULL; counts still full-table", () => {
  assert.match(mig, /WHERE \(p_status IS NULL AND t\.status <> 'pending'\)\n\s+OR t\.status = p_status/);
  assert.match(mig, /'requested', count\(\*\) FILTER \(WHERE status = 'pending'\)/);
  assert.match(mig, /'total',\s+count\(\*\)/);
});
await t("admin UI surfaces truncation, counts untouched", () => {
  const admin = read("app/admin.html");
  assert.match(admin, /id="rev-truncated"/);
  assert.match(admin, /if \(data\.truncated\) \{/);
  assert.match(admin, /Counts above are exact/);
  assert.match(admin, /sb\.rpc\('get_testimonials', \{ p_status: null \}\)/);
});
console.log(`PASS ${n}/${n}`);
