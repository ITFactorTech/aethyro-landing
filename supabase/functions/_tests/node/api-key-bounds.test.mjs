// api-key bounds (2026-12-29): create_api_key name/count caps +
// dashboard escape. Run: node supabase/functions/_tests/node/api-key-bounds.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };
const mig = read("supabase/migrations/20261228000015_create_api_key_bounds.sql");
const dash = read("app/dashboard.html");

await t("name trimmed, >60 raises before insert", () => {
  assert.match(mig, /length\(v_name\) > 60/);
  assert.match(mig, /60 characters or fewer/);
  assert.ok(mig.indexOf("length(v_name)") < mig.indexOf("INSERT INTO public.api_keys"));
});
await t("20-key cap with per-user advisory lock before count", () => {
  assert.match(mig, /pg_advisory_xact_lock\(hashtext\('create_api_key:' \|\| auth\.uid\(\)::text\)\)/);
  assert.match(mig, /count\(\*\) FROM public\.api_keys WHERE user_id = auth\.uid\(\)\) >= 20/);
  assert.ok(mig.indexOf("pg_advisory_xact_lock") < mig.indexOf("count(*)"));
  assert.match(mig, /revoke an existing key first/);
});
await t("same signature/grants, auth required, hash-only storage kept", () => {
  assert.match(mig, /CREATE OR REPLACE FUNCTION public\.create_api_key\(p_name text DEFAULT NULL\)/);
  assert.match(mig, /REVOKE ALL ON FUNCTION public\.create_api_key\(text\) FROM PUBLIC, anon/);
  assert.match(mig, /GRANT EXECUTE ON FUNCTION public\.create_api_key\(text\) TO authenticated/);
  assert.match(mig, /auth\.uid\(\) IS NULL/);
  assert.match(mig, /gen_random_bytes\(24\)/);
});
await t("dashboard escapes name/prefix/id/plaintext, no raw interpolation", () => {
  for (const f of ["teamEsc(k.key_prefix)", "teamEsc(k.name||'API key')", "teamEsc(k.id)", "teamEsc(row.plaintext_key)"])
    assert.ok(dash.includes(f), f);
  assert.doesNotMatch(dash, /\+k\.name/);
  assert.doesNotMatch(dash, /\+k\.key_prefix/);
  assert.doesNotMatch(dash, /data-revoke=\\" '\+k\.id/);
  assert.ok(dash.indexOf("function teamEsc") < dash.indexOf("teamEsc(k.name"));
});
console.log(`PASS ${n}/${n}`);
