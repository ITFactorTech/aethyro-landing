// API keys truncation honesty (2026-12-30 q30): the key list fetch was
// unbounded, so the server row cap could silently hide keys from the
// only revoke surface while the list read as complete; null data read
// as "No API keys yet." Exact count + sentinel limit; truncated or
// unverifiable completeness is disclosed.
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/api-keys-truncation-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };
const src = read("app/dashboard.html");

await t("no unbounded api_keys select or null-data fallback remains", () => {
  assert.ok(!src.includes("select('id,name,key_prefix,created_at,last_used_at,request_count').order"),
    "unbounded api_keys select still present");
  assert.ok(!src.includes("var rows = (r.data||[])"), "null-data fallback still present");
});
await t("exact-count, desc order, sentinel limit above create cap", () => {
  assert.match(src, /var API_KEYS_LIMIT = 100;/);
  assert.match(src, /from\('api_keys'\)\.select\('id,name,key_prefix,created_at,last_used_at,request_count',\{count:'exact'\}\)\.order\('created_at',\{ascending:false\}\)\.limit\(API_KEYS_LIMIT \+ 1\)/);
  assert.match(src, /var shownKeys = r\.data\.slice\(0, API_KEYS_LIMIT\);/);
});
await t("error or non-array data is unknown, not no keys", () => {
  assert.match(src, /if\(!r \|\| r\.error \|\| !Array\.isArray\(r\.data\)\)\{ body\.innerHTML = '<p class="muted" style="font-size:\.78rem">Could not load API keys\.<\/p>'; return; \}/);
});
await t("exact count is truncation authority", () => {
  assert.match(src, /var keyTotal = \(typeof r\.count === 'number' && isFinite\(r\.count\)/);
  assert.match(src, /var keysTruncated = \(keyTotal !== null && keyTotal > shownKeys\.length\);/);
});
await t("truncated and unknown completeness are disclosed", () => {
  assert.match(src, /Showing your ' \+ shownKeys\.length \+ ' most recent keys of ' \+ keyTotal/);
  assert.match(src, /else if\(keyTotal === null\)/);
  assert.match(src, /verify this list is complete/);
});
console.log(`PASS ${n}/${n}`);
