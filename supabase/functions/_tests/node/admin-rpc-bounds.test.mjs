// Admin RPC pagination bounds (2026-12-28): p_limit/p_page clamp
// (NULL/huge no longer unbounded, 0 no longer div-by-zero), same
// signatures/return keys/grants, team header counts full-table.
// Static checks (no live DB in this suite).
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/admin-rpc-bounds.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };
const mig = read("supabase/migrations/20261228000013_admin_rpc_pagination_bounds.sql");

await t("same signatures/grants, admin-gated", () => {
  assert.match(mig, /CREATE OR REPLACE FUNCTION public\.get_admin_users\(p_page integer DEFAULT 1, p_limit integer DEFAULT 25, p_search text DEFAULT NULL::text\)/);
  assert.match(mig, /CREATE OR REPLACE FUNCTION public\.get_agent_missions\(p_limit int DEFAULT 50\)/);
  assert.equal((mig.match(/IF NOT public\.is_admin\(\) THEN/g) || []).length, 2);
  assert.match(mig, /REVOKE EXECUTE ON FUNCTION public\.get_admin_users\(int, int, text\) FROM PUBLIC, anon/);
  assert.match(mig, /GRANT EXECUTE ON FUNCTION public\.get_admin_users\(int, int, text\) TO authenticated/);
  assert.match(mig, /REVOKE EXECUTE ON FUNCTION public\.get_agent_missions\(int\) FROM PUBLIC, anon/);
  assert.match(mig, /GRANT EXECUTE ON FUNCTION public\.get_agent_missions\(int\) TO authenticated/);
});
await t("get_admin_users clamps page/limit before LIMIT; no raw p_limit/p_page in query math", () => {
  assert.match(mig, /v_page\s+:= greatest\(1, coalesce\(p_page, 1\)\)/);
  assert.match(mig, /v_limit\s+:= least\(100, greatest\(1, coalesce\(p_limit, 25\)\)\)/);
  assert.match(mig, /v_offset := \(v_page - 1\) \* v_limit/);
  assert.match(mig, /LIMIT v_limit OFFSET v_offset/);
  assert.doesNotMatch(mig, /LIMIT p_limit/);
  assert.doesNotMatch(mig, /ceil\(v_total::numeric \/ p_limit\)/);
  assert.ok(mig.indexOf("v_limit  :=") < mig.indexOf("LIMIT v_limit"));
});
await t("get_admin_users return keys unchanged, page/pages from clamped values", () => {
  assert.match(mig, /'users', coalesce\(v_users, '\[\]'::jsonb\)/);
  assert.match(mig, /'total', v_total/);
  assert.match(mig, /'page',\s+v_page/);
  assert.match(mig, /'pages', CASE WHEN v_total = 0 THEN 1 ELSE ceil\(v_total::numeric \/ v_limit\) END/);
  assert.match(mig, /'is_paid',\s+\(SELECT count\(\*\) > 0 FROM credit_ledger cl WHERE cl\.user_id = u\.id AND cl\.delta > 0 AND cl\.reason = 'purchase'\)/);
});
await t("get_agent_missions clamps limit 1..200 default 50; return keys unchanged", () => {
  assert.match(mig, /v_limit := least\(200, greatest\(1, coalesce\(p_limit, 50\)\)\)/);
  assert.match(mig, /ORDER BY m\.created_at DESC\n    LIMIT v_limit/);
  assert.match(mig, /'total',\s+v_total/);
  assert.match(mig, /'missions',\s+coalesce\(v_missions, '\[\]'::jsonb\)/);
  assert.match(mig, /'by_division', coalesce\(v_by_division, '\[\]'::jsonb\)/);
  assert.match(mig, /'merged',\s+count\(\*\) FILTER \(WHERE outcome = 'merged'\)/);
});
await t("admin team counts sum by_division, not the missions slice", () => {
  const admin = read("app/admin.html");
  assert.match(admin, /byDivision\.reduce\(\(s, d\) => s \+ \(d\.merged \|\| 0\), 0\)/);
  assert.match(admin, /byDivision\.reduce\(\(s, d\) => s \+ \(d\.rejected \|\| 0\), 0\)/);
  assert.doesNotMatch(admin, /missions\.filter\(m => m\.outcome === 'merged'\)/);
  assert.match(admin, /sb\.rpc\('get_agent_missions', \{ p_limit: 50 \}\)/);
  assert.match(admin, /p_limit:\s+25/);
});
console.log(`PASS ${n}/${n}`);
