// Memory-entry delete row-shape honesty (2027-01-01 q30 0136):
// single-memory delete checked only dr.error/!data/!data.length
// truthiness, so a string/object payload or an array with a
// missing, non-string, or other memory's row falsely confirmed
// deletion, removed the entry, and decremented the count while
// this memory could still be saved and retrieved as context. The
// delete filters memory_embeddings on the memory id and selects
// id without .single(), so only exactly one deleted row with
// id === mem.id confirms it.
// Run: node supabase/functions/_tests/node/memory-entry-delete-row-shape-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const html = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

const start = html.indexOf("function memoryEntryDeleteRow(r, memId){");
const end = html.indexOf("\n  async function saveMessage", start);
assert.ok(start > 0 && end > start);
const factory = new Function(html.slice(start, end) +
  "\nreturn {memoryEntryDeleteRow};");
const { memoryEntryDeleteRow } = factory();
const row = { id: "m-123" };
const ok = (data) => ({ data, error: null });

t("single matching row confirms", () =>
  assert.deepEqual(memoryEntryDeleteRow(ok([row]), "m-123"), row));
t("error result never confirms, even with data", () =>
  assert.equal(memoryEntryDeleteRow({ data: [row], error: { message: "x" } }, "m-123"), null));
t("null result/data is unconfirmed, no throw", () => {
  assert.equal(memoryEntryDeleteRow(null, "m-123"), null);
  assert.equal(memoryEntryDeleteRow(ok(null), "m-123"), null);
});
t("string/object data is unconfirmed", () => {
  assert.equal(memoryEntryDeleteRow(ok("m-123"), "m-123"), null);
  assert.equal(memoryEntryDeleteRow(ok({ length: 1 }), "m-123"), null);
  assert.equal(memoryEntryDeleteRow(ok(row), "m-123"), null);
});
t("empty/multi-row array is unconfirmed", () => {
  assert.equal(memoryEntryDeleteRow(ok([]), "m-123"), null);
  assert.equal(memoryEntryDeleteRow(ok([row, row]), "m-123"), null);
});
t("wrong/missing/non-string id or empty memId unconfirmed", () => {
  assert.equal(memoryEntryDeleteRow(ok([{}]), "m-123"), null);
  assert.equal(memoryEntryDeleteRow(ok([{ id: 42 }]), "m-123"), null);
  assert.equal(memoryEntryDeleteRow(ok([{ id: "m-other" }]), "m-123"), null);
  assert.equal(memoryEntryDeleteRow(ok([null]), "m-123"), null);
  assert.equal(memoryEntryDeleteRow(ok([["m-123"]]), "m-123"), null);
  assert.equal(memoryEntryDeleteRow(ok([row]), ""), null);
  assert.equal(memoryEntryDeleteRow(ok([row]), null), null);
});
t("delete site guarded, no dr.data trust", () => {
  const from = html.indexOf("from('memory_embeddings').delete().eq('id',mem.id)");
  const site = html.slice(from, html.indexOf("list.appendChild(entry)", from));
  assert.match(site, /\.delete\(\)\.eq\('id',mem\.id\)\.select\('id'\)/);
  assert.equal((site.match(/memoryEntryDeleteRow\(dr,mem\.id\)/g) || []).length, 1);
  assert.doesNotMatch(site, /dr\.data/);
  assert.match(site, /Could not delete that memory — it is still saved\./);
});
console.log(`${n}/${n} PASS`);
