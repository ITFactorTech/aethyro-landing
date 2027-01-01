// Conversation list row shape honesty (2026-12-31 q30 1936): the chat
// sidebar validated the payload was an array but trusted row shape —
// a null row threw in makeConvItem after the list was cleared, a
// non-string title coerced and broke search, a non-uuid id reached
// queries as-is. Malformed displayed rows now route to the existing
// couldn't-load branch (stale list kept on refresh); the unrendered
// sentinel row is not gated.
// Run: node supabase/functions/_tests/node/conversation-list-row-shape-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const html = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

// Extract and execute the real loadConversationList with stubs.
const start = html.indexOf("async function loadConversationList(){");
const end = html.indexOf("\n  function makeConvItem", start);
assert.ok(start > 0 && end > start);
const fnSrc = html.slice(start, end);

async function run(rows, stale = []) {
  const state = { allConvs: stale, truncated: false, rendered: null,
    toast: null, sidebar: "" };
  const chain = { select: () => chain, order: () => chain,
    limit: async () => ({ data: rows, error: null }) };
  const factory = new Function("supabase", "CONV_LIST_LIMIT", "$",
    "showToast", "renderConvList", "_allConvs", "_convListTruncated",
    fnSrc + "\nreturn { load: loadConversationList," +
    " get allConvs(){ return _allConvs; }," +
    " get truncated(){ return _convListTruncated; } };");
  const api = factory({ from: () => chain }, 100,
    () => ({ set innerHTML(v) { state.sidebar = v; } }),
    (msg) => { state.toast = msg; },
    (convs) => { state.rendered = convs; },
    stale, false);
  await api.load();
  state.allConvs = api.allConvs; state.truncated = api.truncated;
  return state;
}
const good = { id: "123e4567-e89b-12d3-a456-426614174000",
  title: "Hello", updated_at: "2026-12-31T00:00:00Z" };
const FAIL = /Couldn't load your conversations/;

{ const s = await run([good, { ...good, title: "" }]);
  t("happy path incl. empty title renders unchanged", () => {
    assert.equal(s.rendered.length, 2); assert.equal(s.truncated, false);
    assert.equal(s.toast, null); assert.equal(s.sidebar, "");
  });
}
{ const s = await run([]);
  t("valid empty still renders (empty state downstream)", () => {
    assert.deepEqual(s.rendered, []); assert.equal(s.sidebar, "");
  });
}
{ const rows = Array.from({ length: 100 }, () => ({ ...good }));
  rows.push(null); // malformed sentinel only — never rendered
  const s = await run(rows);
  t("malformed sentinel row does not fail the displayed list", () => {
    assert.equal(s.rendered.length, 100); assert.equal(s.truncated, true);
  });
}
for (const [label, row] of [
  ["null entry", null],
  ["object title", { ...good, title: {} }],
  ["numeric title", { ...good, title: 42 }],
  ["missing title", { id: good.id }],
  ["quote-bearing id", { ...good, id: "x');alert(1);//" }],
  ["object id", { ...good, id: {} }],
]) {
  const s = await run([good, row]);
  t(`malformed displayed row (${label}) => couldn't-load, no render`, () => {
    assert.match(s.sidebar, FAIL); assert.equal(s.rendered, null);
    assert.deepEqual(s.allConvs, []);
  });
}
{ const stale = [good];
  const s = await run([{ ...good, title: {} }], stale);
  t("malformed refresh keeps stale list and toasts", () => {
    assert.match(s.toast, /Couldn't refresh your conversations/);
    assert.equal(s.allConvs, stale); assert.equal(s.rendered, null);
  });
}
console.log(`${n}/${n} PASS`);
