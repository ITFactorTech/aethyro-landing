// Routine-write row-shape honesty (2026-12-31 q30 2336): publish,
// toggle, email, chain and delete checked only
// ur/dr.error/!data/!data.length truthiness, so a string/object
// payload or an array with a missing, non-string, or other
// routine's id falsely confirmed the write and the UI mutated local
// state / toasted success / removed the card. Each write filters on
// the user_routines uuid PK and selects id without .single(), so
// only exactly one returned row with id === rt.id confirms it.
// Run: node supabase/functions/_tests/node/routine-write-row-shape-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const html = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

const start = html.indexOf("function routineWriteRow(r, routineId){");
const end = html.indexOf("\n  async function saveMessage", start);
assert.ok(start > 0 && end > start);
const factory = new Function(html.slice(start, end) +
  "\nreturn {routineWriteRow};");
const { routineWriteRow } = factory();
const row = { id: "r-123" };
const ok = (data) => ({ data, error: null });

t("single matching row confirms", () =>
  assert.deepEqual(routineWriteRow(ok([row]), "r-123"), row));
t("error result never confirms, even with data", () =>
  assert.equal(routineWriteRow({ data: [row], error: { message: "x" } }, "r-123"), null));
t("null result/data is unconfirmed, no throw", () => {
  assert.equal(routineWriteRow(null, "r-123"), null);
  assert.equal(routineWriteRow(ok(null), "r-123"), null);
});
t("string/object data is unconfirmed", () => {
  assert.equal(routineWriteRow(ok("r-123"), "r-123"), null);
  assert.equal(routineWriteRow(ok({ length: 1 }), "r-123"), null);
  assert.equal(routineWriteRow(ok(row), "r-123"), null);
});
t("empty/multi-row array is unconfirmed", () => {
  assert.equal(routineWriteRow(ok([]), "r-123"), null);
  assert.equal(routineWriteRow(ok([row, row]), "r-123"), null);
});
t("missing/non-string/wrong id is unconfirmed", () => {
  assert.equal(routineWriteRow(ok([{}]), "r-123"), null);
  assert.equal(routineWriteRow(ok([{ id: 42 }]), "r-123"), null);
  assert.equal(routineWriteRow(ok([{ id: true }]), "r-123"), null);
  assert.equal(routineWriteRow(ok([{ id: "r-other" }]), "r-123"), null);
  assert.equal(routineWriteRow(ok([row]), ""), null);
  assert.equal(routineWriteRow(ok([row]), null), null);
});
t("all five routine write sites guarded, no ur/dr.data trust", () => {
  const card = html.slice(html.indexOf("var pubBtn="),
    html.indexOf("actions.appendChild(togWrap)"));
  assert.equal((card.match(/routineWriteRow\(ur,rt\.id\)/g) || []).length, 4);
  assert.equal((card.match(/routineWriteRow\(dr,rt\.id\)/g) || []).length, 1);
  assert.doesNotMatch(card, /ur\.data|dr\.data/);
});
console.log(`${n}/${n} PASS`);
