// Document-delete row-shape honesty (2027-01-01 q30 0036): remove
// checked only res.error/!data/!data.length truthiness, so a
// string/object payload or an array with a missing, non-string, or
// other document's row falsely confirmed removal and the card faded
// while the document could still be in the knowledge base and
// retrievable. id is the uuid PK and the delete selects id without
// .single(), so only exactly one deleted row with id === doc.id
// confirms it.
// Run: node supabase/functions/_tests/node/document-delete-row-shape-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const html = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

const start = html.indexOf("function documentDeleteRow(r, docId){");
const end = html.indexOf("\n  async function saveMessage", start);
assert.ok(start > 0 && end > start);
const factory = new Function(html.slice(start, end) +
  "\nreturn {documentDeleteRow};");
const { documentDeleteRow } = factory();
const row = { id: "d-123" };
const ok = (data) => ({ data, error: null });

t("single matching deleted row confirms", () =>
  assert.deepEqual(documentDeleteRow(ok([row]), "d-123"), row));
t("error result never confirms, even with data", () =>
  assert.equal(documentDeleteRow({ data: [row], error: { message: "x" } }, "d-123"), null));
t("null result/data is unconfirmed, no throw", () => {
  assert.equal(documentDeleteRow(null, "d-123"), null);
  assert.equal(documentDeleteRow(ok(null), "d-123"), null);
});
t("string/object data is unconfirmed", () => {
  assert.equal(documentDeleteRow(ok("d-123"), "d-123"), null);
  assert.equal(documentDeleteRow(ok({ length: 1 }), "d-123"), null);
  assert.equal(documentDeleteRow(ok(row), "d-123"), null);
});
t("empty/multi-row array is unconfirmed", () => {
  assert.equal(documentDeleteRow(ok([]), "d-123"), null);
  assert.equal(documentDeleteRow(ok([row, row]), "d-123"), null);
});
t("missing/non-string/wrong id or empty/null docId is unconfirmed", () => {
  assert.equal(documentDeleteRow(ok([{}]), "d-123"), null);
  assert.equal(documentDeleteRow(ok([{ id: 42 }]), "d-123"), null);
  assert.equal(documentDeleteRow(ok([{ id: "d-other" }]), "d-123"), null);
  assert.equal(documentDeleteRow(ok([row]), ""), null);
  assert.equal(documentDeleteRow(ok([row]), null), null);
});
t("delete site guarded, no res.data trust", () => {
  const site = html.slice(html.indexOf("from('user_documents').delete()"),
    html.indexOf("loadIntelStats();", html.indexOf("from('user_documents').delete()")));
  assert.match(site, /\.delete\(\)\.eq\('id',doc\.id\)\.select\('id'\)/);
  assert.equal((site.match(/documentDeleteRow\(res,doc\.id\)/g) || []).length, 1);
  assert.doesNotMatch(site, /res\.data/);
  assert.match(site, /Delete failed — that document is still in your knowledge base\./);
});
console.log(`${n}/${n} PASS`);
