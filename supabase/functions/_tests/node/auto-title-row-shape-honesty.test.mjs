// Auto-title row-shape honesty (2026-12-31 q30 2306): only
// tr.error/!tr.data/!tr.data.length truthiness was checked, so a
// string/object payload or an array with a missing, non-string, or
// other conversation's id falsely confirmed the title update and
// the UI showed a title that may never have landed. The update
// filters on the conversations uuid PK and selects id without
// .single(), so only exactly one returned row with id === convId
// confirms it.
// Run: node supabase/functions/_tests/node/auto-title-row-shape-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const html = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

const start = html.indexOf("function titleUpdateRow(tr, convId){");
const end = html.indexOf("\n  async function saveMessage", start);
assert.ok(start > 0 && end > start);
const factory = new Function(html.slice(start, end) +
  "\nreturn {titleUpdateRow};");
const { titleUpdateRow } = factory();
const row = { id: "c-123" };
const ok = (data) => ({ data, error: null });

t("single matching row confirms", () =>
  assert.deepEqual(titleUpdateRow(ok([row]), "c-123"), row));
t("error result never confirms, even with data", () =>
  assert.equal(titleUpdateRow({ data: [row], error: { message: "x" } }, "c-123"), null));
t("null result/data is unconfirmed, no throw", () => {
  assert.equal(titleUpdateRow(null, "c-123"), null);
  assert.equal(titleUpdateRow(ok(null), "c-123"), null);
});
t("string/object data is unconfirmed", () => {
  assert.equal(titleUpdateRow(ok("c-123"), "c-123"), null);
  assert.equal(titleUpdateRow(ok({ length: 1 }), "c-123"), null);
  assert.equal(titleUpdateRow(ok(row), "c-123"), null);
});
t("empty/multi-row array is unconfirmed", () => {
  assert.equal(titleUpdateRow(ok([]), "c-123"), null);
  assert.equal(titleUpdateRow(ok([row, row]), "c-123"), null);
});
t("missing/non-string/wrong id is unconfirmed", () => {
  assert.equal(titleUpdateRow(ok([{}]), "c-123"), null);
  assert.equal(titleUpdateRow(ok([{ id: 42 }]), "c-123"), null);
  assert.equal(titleUpdateRow(ok([{ id: true }]), "c-123"), null);
  assert.equal(titleUpdateRow(ok([{ id: "c-other" }]), "c-123"), null);
  assert.equal(titleUpdateRow(ok([row]), ""), null);
  assert.equal(titleUpdateRow(ok([row]), null), null);
});
t("auto-title returns early on malformed row, no tr.data trust", () => {
  const title = html.slice(html.indexOf("/* Auto-title:"),
    html.indexOf("} else if(!bubble.classList.contains('error')){"));
  assert.match(title, /if\(!titleUpdateRow\(tr,convId\)\) return;/);
  assert.doesNotMatch(title, /tr\.data/);
});
console.log(`${n}/${n} PASS`);
