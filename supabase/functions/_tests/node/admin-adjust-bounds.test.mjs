// admin_adjust_credits fail-loud bounds (2026-12-28): NULL/unknown user,
// NULL/zero amount, |amount| > 100000 raise clear errors before INSERT;
// reason trimmed/capped 500; same signature/return keys/grants; UI caps.
// Static checks (no live DB in this suite).
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/admin-adjust-bounds.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };
const mig = read("supabase/migrations/20261228000014_admin_adjust_credits_bounds.sql");
const insertAt = mig.indexOf("INSERT INTO credit_ledger");

await t("same signature/grants, admin-gated", () => {
  assert.match(mig, /CREATE OR REPLACE FUNCTION public\.admin_adjust_credits\(\s+p_user_id uuid,\s+p_amount\s+integer,\s+p_reason\s+text DEFAULT 'manual adjustment'::text\s+\)/);
  assert.match(mig, /IF NOT public\.is_admin\(\) THEN/);
  assert.match(mig, /REVOKE EXECUTE ON FUNCTION public\.admin_adjust_credits\(uuid, int, text\) FROM PUBLIC, anon/);
  assert.match(mig, /GRANT EXECUTE ON FUNCTION public\.admin_adjust_credits\(uuid, int, text\) TO authenticated/);
});
await t("NULL/unknown user and NULL/zero amount raise before INSERT", () => {
  for (const re of [
    /IF p_user_id IS NULL THEN\s+RAISE EXCEPTION 'User id is required'/,
    /IF NOT EXISTS \(SELECT 1 FROM auth\.users WHERE id = p_user_id\) THEN\s+RAISE EXCEPTION 'User not found'/,
    /IF p_amount IS NULL OR p_amount = 0 THEN\s+RAISE EXCEPTION 'Amount must be non-zero'/,
  ]) {
    assert.match(mig, re);
    assert.ok(mig.search(re) < insertAt, "validation must precede INSERT");
  }
});
await t("|amount| capped at 100000 before INSERT", () => {
  const re = /IF abs\(p_amount\) > 100000 THEN/;
  assert.match(mig, re);
  assert.ok(mig.search(re) < insertAt);
});
await t("reason trimmed, empty defaults, capped 500; ledger shape unchanged", () => {
  assert.match(mig, /v_reason := left\(coalesce\(nullif\(btrim\(p_reason\), ''\), 'manual adjustment'\), 500\)/);
  assert.match(mig, /VALUES \(p_user_id, p_amount, 'admin_adjustment', jsonb_build_object\('note', v_reason\)\)/);
  assert.doesNotMatch(mig, /coalesce\(p_reason, 'manual adjustment'\)/);
});
await t("return keys unchanged", () => {
  assert.match(mig, /'ok',\s+true/);
  assert.match(mig, /'user_id',\s+p_user_id/);
  assert.match(mig, /'delta',\s+p_amount/);
  assert.match(mig, /'new_balance', v_new_balance/);
});
await t("admin modal caps amount/reason client-side", () => {
  const admin = read("app/admin.html");
  assert.match(admin, /id="modal-amount" type="number" min="-100000" max="100000" step="1"/);
  assert.match(admin, /id="modal-reason" type="text" maxlength="500"/);
  assert.match(admin, /if \(Math\.abs\(amount\) > 100000\)/);
});
console.log(`PASS ${n}/${n}`);
