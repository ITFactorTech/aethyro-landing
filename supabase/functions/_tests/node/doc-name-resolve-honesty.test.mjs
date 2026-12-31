// Doc-name resolve honesty (2026-12-30 q30): non-array/null data and
// partial resolves (deleted document, RLS, malformed row) silently
// rendered document hits as generic "document" with no disclosure,
// while only dn.error set docNamesFailed. Unknown/partial is not
// resolved: dedupe ids, guard data shape and row shape, and disclose
// any requested id still uncached after the resolve.
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/doc-name-resolve-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };
const src = read("app/chat.html");
const seg = src.slice(src.indexOf("async function runGlobalSearch"), src.indexOf("$('searchForm')"));

await t("old null-data fallback gone", () => {
  assert.ok(!seg.includes("(dn.data||[])"), "(dn.data||[]) fallback still present");
});
await t("missing ids deduped and falsy document_id dropped", () => {
  assert.match(seg, /var missingDocIds=\[\.\.\.new Set\(merged\.filter\(function\(r\)\{return r\.kind==='document'&&r\.document_id&&!docNameCache\[r\.document_id\];\}\)\.map\(function\(r\)\{return r\.document_id;\}\)\)\];/);
});
await t("error or non-array data flags failure, throw still caught", () => {
  assert.match(seg, /if\(dn\.error\|\|!Array\.isArray\(dn\.data\)\) docNamesFailed=true;/);
  assert.match(seg, /\}catch\(e\)\{ docNamesFailed=true; \}/);
});
await t("only well-formed rows cached", () => {
  assert.match(seg, /dn\.data\.forEach\(function\(d\)\{ if\(d&&d\.id&&typeof d\.name==='string'&&d\.name\) docNameCache\[d\.id\]=d\.name; \}\);/);
});
await t("partial resolve discloses via existing banner", () => {
  assert.match(seg, /if\(missingDocIds\.some\(function\(id\)\{return !docNameCache\[id\];\}\)\) docNamesFailed=true;/);
  assert.match(seg, /Document names could not be loaded — document results are shown without their names/);
});
console.log(`PASS ${n}/${n}`);
