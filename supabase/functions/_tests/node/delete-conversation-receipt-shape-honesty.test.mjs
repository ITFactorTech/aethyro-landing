// Delete-conversation receipt-shape honesty (2026-12-31 q30 2106):
// deleteConversation trusted any no-error RPC result — a null or
// malformed/wrong-conversation receipt still removed the sidebar row,
// falsely confirming deletion, and a null result or thrown RPC left
// the user with no alert. Only a signed receipt whose payload names
// this conversation confirms now; malformed/thrown keeps the row with
// "could not confirm … reload" wording, clean error keeps try-again.
// Run: node supabase/functions/_tests/node/delete-conversation-receipt-shape-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const html = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };

const start = html.indexOf("async function deleteConversation(convId, el){");
const end = html.indexOf("\n  var _lastReceipt", start);
assert.ok(start > 0 && end > start);
const fnSrc = html.slice(start, end);
const ID = "123e4567-e89b-12d3-a456-426614174000";
const OTHER = "123e4567-e89b-12d3-a456-426614174001";
const receipt = (cid) => ({ receipt_id: "r-1", signature: "sig",
  payload: { conversation_id: cid, message_count: 3 } });

async function run(result, { confirmOk = true, throws = false } = {}) {
  const state = { removed: false, newChat: false, shown: null, alert: null };
  const el = { remove() { state.removed = true; } };
  const supabase = { rpc: async () => { if (throws) throw new Error("net"); return result; } };
  const factory = new Function("supabase", "confirm", "alert", "currentConvId",
    "startNewChat", "showDeletionReceipt",
    fnSrc + "\nreturn deleteConversation;");
  const deleteConversation = factory(supabase, () => confirmOk,
    (msg) => { state.alert = msg; }, ID,
    () => { state.newChat = true; }, (rc) => { state.shown = rc; });
  await deleteConversation(ID, el);
  return state;
}
const confirmed = (s) => s.removed && s.newChat && s.shown && s.alert === null;
const kept = (s, kind) => !s.removed && !s.newChat && !s.shown && s.alert &&
  (kind === "unconfirmed" ? /could not confirm/i.test(s.alert)
                          : s.alert.includes("Please try again"));

await t("valid receipt confirms", async () =>
  assert.ok(confirmed(await run({ data: receipt(ID), error: null }))));
await t("uppercase conversation_id confirms", async () =>
  assert.ok(confirmed(await run({ data: receipt(ID.toUpperCase()), error: null }))));
await t("wrong-conversation receipt keeps row unconfirmed", async () =>
  assert.ok(kept(await run({ data: receipt(OTHER), error: null }), "unconfirmed")));
await t("null data keeps row unconfirmed", async () =>
  assert.ok(kept(await run({ data: null, error: null }), "unconfirmed")));
await t("string data keeps row unconfirmed", async () =>
  assert.ok(kept(await run({ data: "deleted", error: null }), "unconfirmed")));
await t("missing signature keeps row unconfirmed", async () => {
  const rc = receipt(ID); delete rc.signature;
  assert.ok(kept(await run({ data: rc, error: null }), "unconfirmed"));
});
await t("null result keeps row unconfirmed, no throw", async () =>
  assert.ok(kept(await run(null), "unconfirmed")));
await t("thrown RPC keeps row unconfirmed, no throw", async () =>
  assert.ok(kept(await run(null, { throws: true }), "unconfirmed")));
await t("error keeps row with try-again wording", async () =>
  assert.ok(kept(await run({ data: null, error: { message: "x" } }), "error")));
await t("cancelled confirm does nothing", async () => {
  const s = await run({ data: receipt(ID), error: null }, { confirmOk: false });
  assert.ok(!s.removed && !s.shown && s.alert === null);
});
console.log(`${n}/${n} PASS`);
