// Frontend upload honesty (2026-12-29): upload toast reflects the
// server's embedded_chunks truth (0 = stored but unsearchable, partial
// named), and a failed document-list load is not shown as empty.
// Run: node supabase/functions/_tests/node/upload-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const src = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("zero embedded chunks toasts error, not knowledge-base success", () => {
  assert.match(src, /typeof d\.embedded_chunks==='number'&&d\.embedded_chunks===0/);
  assert.match(src, /saved but not searchable — embedding failed\. Remove it and re-upload to retry\./);
});
t("partial embedding names searchable counts", () => {
  assert.match(src, /d\.embedded_chunks<d\.chunks/);
  assert.match(src, /' of '\+d\.chunks\+' sections searchable'/);
});
t("full success toast preserved; non-JSON body cannot throw past r.ok check", () => {
  assert.match(src, /showToast\(f\.name\+' added to knowledge base','ok'\)/);
  assert.match(src, /var d=await r\.json\(\)\.catch\(function\(\)\{return \{\};\}\);/);
});
t("document list load error distinct from empty", () => {
  const docs = src.slice(src.indexOf("async function loadDocuments"), src.indexOf("function populateChainSelect"));
  assert.match(docs, /if\(r\.error\|\|!Array\.isArray\(r\.data\)\)\{ list\.innerHTML='[^']*Couldn\\'t load your documents/);
  assert.doesNotMatch(docs, /if\(r\.error\|\|!r\.data\|\|!r\.data\.length\)/);
  assert.match(docs, /if\(!docs\.length\)\{/);
});
console.log(`upload-honesty: ${n}/${n} PASS`);
