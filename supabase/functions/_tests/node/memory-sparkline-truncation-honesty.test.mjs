// Memory sparkline truncation honesty (2026-12-30 q30): the 30-day
// growth fetch was unbounded/unordered, so the server row cap silently
// truncated bars and the "N memories" total. Exact count + desc order
// + sentinel limit; truncated/unknown totals are disclosed, never
// summed from returned rows.
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/memory-sparkline-truncation-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };
const src = read("app/chat.html");

await t("no unbounded sparkline select remains", () => {
  assert.ok(!src.includes("select('created_at').gte('created_at',thirtyDaysAgo);"),
    "unbounded sparkline select still present");
  assert.ok(!src.includes("var totalMems=vals.reduce"), "row-sum total claim still present");
});
await t("exact-count, desc order, sentinel limit", () => {
  assert.match(src, /var SPARK_LIMIT=1000;/);
  assert.match(src, /from\('memory_embeddings'\)\.select\('created_at',\{count:'exact'\}\)\.gte\('created_at',thirtyDaysAgo\)\.order\('created_at',\{ascending:false\}\)\.limit\(SPARK_LIMIT\+1\)/);
  assert.match(src, /var rows=gr\.data\.slice\(0,SPARK_LIMIT\);/);
});
await t("error or non-array data is unknown, not no activity", () => {
  assert.match(src, /if\(!gr\|\|gr\.error\|\|!Array\.isArray\(gr\.data\)\)\{ \$\('memSparkEmpty'\)\.textContent="couldn't load memory activity"; return; \}/); // 0106: nullish guard
  assert.match(src, /if\(!rows\.length&&sparkTotal>0\)\{ \$\('memSparkEmpty'\)\.textContent="couldn't load memory activity"; return; \}/);
});
await t("exact count is truncation authority", () => {
  assert.match(src, /var sparkTotal=statCount\(gr\);/); // 0106: validated total
  assert.match(src, /var sparkTruncated=\(sparkTotal!==null&&sparkTotal>rows\.length\);/);
});
await t("label branches: truncated disclosed, complete exact, unknown unclaimed", () => {
  assert.match(src, /'most recent '\+rows\.length\.toLocaleString\(\)\+' of '\+sparkTotal\.toLocaleString\(\)\+' memories'/);
  assert.match(src, /sparkTotal!==null \? sparkTotal\.toLocaleString\(\)\+' memories' : 'memory activity — total unavailable'/);
});
console.log(`PASS ${n}/${n}`);
