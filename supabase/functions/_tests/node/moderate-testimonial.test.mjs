// moderate_testimonial fail-loud (2026-12-28): NULL approve must not
// silently reject; 0-row no-op must raise, same-decision repeat is
// idempotent. Static checks (no live DB in this suite).
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/moderate-testimonial.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };
const mig = read("supabase/migrations/20261228000011_moderate_testimonial_fail_loud.sql");

await t("null id/approve raises before any UPDATE", () => {
  assert.match(mig, /IF p_id IS NULL OR p_approve IS NULL THEN\n\s+RAISE EXCEPTION/);
  assert.ok(mig.indexOf("p_approve IS NULL") < mig.indexOf("UPDATE public.testimonials"));
});
await t("decision still submitted-only, admin-gated, same signature", () => {
  assert.match(mig, /CREATE OR REPLACE FUNCTION public\.moderate_testimonial\(p_id uuid, p_approve boolean\)\nRETURNS void/);
  assert.match(mig, /IF NOT public\.is_admin\(\) THEN/);
  assert.match(mig, /WHERE id = p_id AND status = 'submitted'/);
  assert.match(mig, /REVOKE EXECUTE ON FUNCTION public\.moderate_testimonial\(uuid, boolean\) FROM PUBLIC, anon/);
  assert.match(mig, /GRANT EXECUTE ON FUNCTION public\.moderate_testimonial\(uuid, boolean\) TO authenticated/);
});
await t("0 rows: not-found and conflict raise, same decision idempotent", () => {
  assert.match(mig, /GET DIAGNOSTICS v_updated = ROW_COUNT/);
  assert.match(mig, /IF NOT FOUND THEN\n\s+RAISE EXCEPTION 'Testimonial not found'/);
  assert.match(mig, /\(p_approve AND v_status IN \('approved', 'published'\)\)\n\s+OR \(NOT p_approve AND v_status = 'rejected'\)/);
  assert.match(mig, /RAISE EXCEPTION 'Testimonial is not awaiting moderation \(status=%\)', v_status/);
});
await t("admin UI: in-flight guard, error path re-arms row", () => {
  const admin = read("app/admin.html");
  assert.match(admin, /if \(row && row\.dataset\.busy\) return;/);
  assert.match(admin, /delete row\.dataset\.busy; row\.style\.opacity = '1';/);
  assert.match(admin, /sb\.rpc\('moderate_testimonial', \{ p_id: id, p_approve: approve \}\)/);
});
console.log(`PASS ${n}/${n}`);
