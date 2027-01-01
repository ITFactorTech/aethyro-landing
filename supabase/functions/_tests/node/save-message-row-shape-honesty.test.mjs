// saveMessage row-shape honesty (2026-12-31 q30 2236): only
// r.error/!r.data/!r.data.id truthiness was checked, so a truthy
// non-string id (number/object/true) falsely confirmed the message
// saved with no warning. Only a non-array object row with a
// non-empty string id (messages.id is uuid) confirms persistence.
// Run: node supabase/functions/_tests/node/save-message-row-shape-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const html = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

const start = html.indexOf("function savedMessageRow(r){");
const end = html.indexOf("\n  async function saveMessage", start);
assert.ok(start > 0 && end > start);
const factory = new Function(html.slice(start, end) +
  "\nreturn {savedMessageRow};");
const { savedMessageRow } = factory();
const row = { id: "m-123" };
const ok = (data) => ({ data, error: null });

t("inserted row confirms", () =>
  assert.deepEqual(savedMessageRow(ok(row)), row));
t("error result never confirms, even with data", () =>
  assert.equal(savedMessageRow({ data: row, error: { message: "x" } }), null));
t("null result/data is unconfirmed, no throw", () => {
  assert.equal(savedMessageRow(null), null);
  assert.equal(savedMessageRow(ok(null)), null);
});
t("array/string data is unconfirmed", () => {
  const arr = [row]; arr.id = "m-123";
  assert.equal(savedMessageRow(ok(arr)), null);
  assert.equal(savedMessageRow(ok("m-123")), null);
});
t("missing/empty/non-string id is unconfirmed", () => {
  assert.equal(savedMessageRow(ok({})), null);
  assert.equal(savedMessageRow(ok({ id: "" })), null);
  assert.equal(savedMessageRow(ok({ id: 42 })), null);
  assert.equal(savedMessageRow(ok({ id: true })), null);
  assert.equal(savedMessageRow(ok({ id: {} })), null);
  assert.equal(savedMessageRow(ok({ id: ["m-123"] })), null);
});
t("saveMessage throws unconfirmed on malformed row, no r.data trust", () => {
  const body = html.slice(end, html.indexOf("\n  /* ── Render a bubble", end));
  assert.match(body, /if\(!savedMessageRow\(r\)\) throw new Error\('unconfirmed'\);/);
  assert.doesNotMatch(body, /r\.data/);
});
console.log(`${n}/${n} PASS`);
