// Documents truncation honesty (2026-12-30 q30): the knowledge-base
// panel fetched .limit(20) and rendered the newest documents as the
// whole list, a null/non-array payload rendered as confirmed-empty,
// and a thrown query could leave the panel on Loading. Fetch a
// sentinel row, disclose truncation only when it exists, and treat
// thrown or malformed loads as couldn't-load.
// Run: node supabase/functions/_tests/node/documents-truncation-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const html = readFileSync(new URL("app/chat.html", root), "utf8");
const start = html.indexOf("async function loadDocuments()");
assert.ok(start >= 0, "loadDocuments present");
const end = html.indexOf("function populateChainSelect", start);
assert.ok(end > start, "loadDocuments bounded");
const src = html.slice(start, end);
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("sentinel row fetched, displayed set capped at 20", () => {
  assert.match(src, /var DOC_LIMIT=20;/);
  assert.match(src, /\.limit\(DOC_LIMIT \+ 1\);/);
  assert.doesNotMatch(src, /\.limit\(20\);/);
  assert.match(src, /var docs=r\.data\.slice\(0,DOC_LIMIT\);/);
  assert.match(src, /docs\.forEach\(function\(doc\)\{/);
  assert.doesNotMatch(src, /r\.data\.forEach/);
});
t("truncation disclosed only when sentinel present, no total claimed", () => {
  assert.match(src, /var hasMoreDocs=r\.data\.length>DOC_LIMIT;/);
  assert.match(src, /if\(hasMoreDocs\)\{/);
  assert.match(src, /Showing your '\+DOC_LIMIT\+' most recent documents — older documents exist but aren\\'t shown here\./);
});
t("thrown or malformed load is couldn't-load, never false-empty", () => {
  assert.match(src, /catch\(e\)\{ r=\{data:null,error:e\}; \}/);
  assert.match(src, /if\(r\.error\|\|!Array\.isArray\(r\.data\)\)\{ list\.innerHTML='[^']*Couldn\\'t load your documents/);
  assert.doesNotMatch(src, /if\(!r\.data\|\|!r\.data\.length\)/);
});
t("valid empty still shows the empty state", () => {
  assert.match(src, /if\(!docs\.length\)\{/);
  assert.match(src, /No documents yet/);
  assert.ok(src.indexOf("if(r.error||!Array.isArray(r.data))") < src.indexOf("if(!docs.length)"));
});
console.log(`${n}/${n} PASS`);
