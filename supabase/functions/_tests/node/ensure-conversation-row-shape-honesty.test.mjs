// ensureConversation row-shape honesty (2026-12-31 q30 2206): only
// r.error/!r.data were checked, then r.data.id/title were trusted —
// a row without an id activated "undefined", listed a bogus sidebar
// item, and returned undefined so the user message went unpersisted
// while every later send inserted another row. Only the exact
// inserted row (non-empty string id, title as inserted) confirms.
// Run: node supabase/functions/_tests/node/ensure-conversation-row-shape-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const html = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

const start = html.indexOf("function createdConversationRow(r, title){");
const end = html.indexOf("\n  async function ensureConversation", start);
assert.ok(start > 0 && end > start);
const factory = new Function(html.slice(start, end) +
  "\nreturn {createdConversationRow};");
const { createdConversationRow } = factory();
const title = "Hello there";
const row = { id: "c-123", title };
const ok = (data) => ({ data, error: null });

t("exact inserted row confirms", () =>
  assert.deepEqual(createdConversationRow(ok(row), title), row));
t("error result never confirms, even with data", () =>
  assert.equal(createdConversationRow({ data: row, error: { message: "x" } }, title), null));
t("null result/data is unconfirmed, no throw", () => {
  assert.equal(createdConversationRow(null, title), null);
  assert.equal(createdConversationRow(ok(null), title), null);
});
t("array/string data is unconfirmed", () => {
  assert.equal(createdConversationRow(ok([row]), title), null);
  assert.equal(createdConversationRow(ok("c-123"), title), null);
});
t("missing/empty/non-string id is unconfirmed", () => {
  assert.equal(createdConversationRow(ok({ title }), title), null);
  assert.equal(createdConversationRow(ok({ id: "", title }), title), null);
  assert.equal(createdConversationRow(ok({ id: 42, title }), title), null);
  assert.equal(createdConversationRow(ok({ id: {}, title }), title), null);
});
t("missing/non-string/mismatched title is unconfirmed", () => {
  assert.equal(createdConversationRow(ok({ id: "c-123" }), title), null);
  assert.equal(createdConversationRow(ok({ id: "c-123", title: {} }), title), null);
  assert.equal(createdConversationRow(ok({ id: "c-123", title: "Other chat" }), title), null);
});
t("ensureConversation throws on unconfirmed, activates only row", () => {
  const body = html.slice(end, html.indexOf("\n  /* ── Persist a message", end));
  assert.match(body, /var row=createdConversationRow\(r,title\);/);
  assert.match(body, /if\(!row\) throw new Error\('Could not create conversation'\);/);
  assert.doesNotMatch(body, /r\.data/);
});
console.log(`${n}/${n} PASS`);
