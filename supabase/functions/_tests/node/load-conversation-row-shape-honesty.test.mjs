// loadConversation row shape honesty (2026-12-31 q30 2006): message
// rows were shape-validated but the conversation row was trusted
// beyond truthiness — a non-string title coerced into chatTitle after
// the thread was replaced, and a row with a different id titled this
// thread with another conversation's name. Malformed rows now route
// to the existing couldn't-open toast before the messages query,
// leaving the current thread intact.
// Run: node supabase/functions/_tests/node/load-conversation-row-shape-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const html = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

const start = html.indexOf("async function loadConversation(convId){");
const end = html.indexOf("\n  /* ── New chat", start);
assert.ok(start > 0 && end > start);
const fnSrc = html.slice(start, end);

const ID = "123e4567-e89b-12d3-a456-426614174000";
const MSGS = [{ role: "user", content: "hi" },
              { role: "assistant", content: "hello" }];

async function run(convData, convId = ID) {
  const state = { toast: null, added: [], active: null,
    msgQueries: 0, msgsCleared: false, title: "Old title" };
  const els = {
    msgs: { set innerHTML(v) { if (v === "") state.msgsCleared = true; },
      appendChild() {}, scrollTop: 0, scrollHeight: 0 },
    chatTitle: { set textContent(v) { state.title = v; },
      get textContent() { return state.title; } },
  };
  const supabase = { from(table) {
    if (table === "conversations") {
      const chain = { select: () => chain, eq: () => chain,
        single: async () => ({ data: convData, error: null }) };
      return chain;
    }
    state.msgQueries++;
    const chain = { select: () => chain, eq: () => chain,
      order: () => chain,
      limit: async () => ({ data: [...MSGS].reverse(), error: null }) };
    return chain;
  } };
  const factory = new Function("supabase", "$", "showToast", "addMessage",
    "setActiveConv", "history", "_loadConvSeq", "MSG_LOAD_LIMIT",
    "document",
    fnSrc + "\nreturn { load: loadConversation," +
    " get history(){ return history; } };");
  const api = factory(supabase, (id) => els[id],
    (msg) => { state.toast = msg; },
    (role, content) => state.added.push({ role, content }),
    (id) => { state.active = id; },
    [{ role: "user", content: "old" }], 0, 500,
    { createElement: () => ({ style: {}, textContent: "" }) });
  await api.load(convId);
  state.history = api.history;
  return state;
}
const good = { id: ID, title: "Hello" };
const FAIL = /Couldn't open that conversation/;

{ const s = await run(good);
  t("happy path opens thread with its title", () => {
    assert.equal(s.title, "Hello"); assert.equal(s.active, ID);
    assert.deepEqual(s.added, MSGS); assert.equal(s.toast, null);
    assert.deepEqual(s.history, MSGS);
  });
}
{ const s = await run({ ...good, title: "" });
  t("empty title still opens (blank header, as before)", () => {
    assert.equal(s.title, ""); assert.equal(s.active, ID);
    assert.equal(s.toast, null);
  });
}
{ const s = await run(good, ID.toUpperCase());
  t("uppercase convId still matches lowercase row id", () => {
    assert.equal(s.title, "Hello"); assert.equal(s.toast, null);
    assert.equal(s.active, ID.toUpperCase());
  });
}
for (const [label, data] of [
  ["string data", "Hello"],
  ["array data", [good]],
  ["object title", { ...good, title: {} }],
  ["numeric title", { ...good, title: 42 }],
  ["missing title", { id: ID }],
  ["mismatched id", { id: "123e4567-e89b-12d3-a456-426614174001",
                      title: "Other" }],
  ["non-uuid id", { id: "x');alert(1);//", title: "Hello" }],
  ["numeric id", { id: 42, title: "Hello" }],
]) {
  const s = await run(data);
  t(`malformed row (${label}) => couldn't-open, thread intact`, () => {
    assert.match(s.toast, FAIL);
    assert.equal(s.msgQueries, 0);
    assert.equal(s.msgsCleared, false);
    assert.equal(s.title, "Old title");
    assert.equal(s.active, null);
    assert.deepEqual(s.history, [{ role: "user", content: "old" }]);
  });
}
console.log(`${n}/${n} PASS`);
