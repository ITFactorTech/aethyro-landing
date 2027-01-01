// Rename returned-row shape honesty (2026-12-31 q30 2036): the
// rename update result was trusted on r.data.length alone — a row
// with another conversation's id falsely confirmed the optimistic
// title, and a null result threw on r.error leaving it in place.
// Only exactly one row whose id matches c.id confirms now; malformed
// results revert with "could not confirm" wording, clean 0-row keeps
// the firmer "old title is still saved".
// Run: node supabase/functions/_tests/node/rename-returned-row-shape-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const html = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };

const start = html.indexOf("function startRename(c,el,titleSpan){");
const end = html.indexOf("\n  function renderConvList", start);
assert.ok(start > 0 && end > start);
const fnSrc = html.slice(start, end);
const ID = "123e4567-e89b-12d3-a456-426614174000";
const OTHER = "123e4567-e89b-12d3-a456-426614174001";

async function run(result) {
  const state = { toast: null, chatTitle: "Old" };
  const titleSpan = { textContent: "Old", title: "Old" };
  const input = { value: "New", className: "", focus() {}, select() {},
    blur() { this._l.blur(); }, addEventListener(k, f) { (this._l ??= {})[k] = f; } };
  const el = { replaceChild() {} };
  const c = { id: ID, title: "Old" };
  const supabase = { from: () => { const chain = {
    update: () => chain, eq: () => chain,
    select: async () => result }; return chain; } };
  const factory = new Function("supabase", "$", "showToast", "document",
    "currentConvId", fnSrc + "\nreturn startRename;");
  const startRename = factory(supabase,
    () => ({ set textContent(v) { state.chatTitle = v; } }),
    (msg) => { state.toast = msg; },
    { createElement: () => input }, ID);
  startRename(c, el, titleSpan);
  input.value = "New";
  input.blur();
  await new Promise((r) => setTimeout(r, 10));
  return { ...state, title: titleSpan.textContent, cTitle: c.title };
}
const confirmed = (s) => s.title === "New" && s.cTitle === "New" &&
  s.chatTitle === "New" && s.toast === null;
const reverted = (s, kind) => s.title === "Old" && s.cTitle === "Old" &&
  s.chatTitle === "Old" && s.toast &&
  (kind === "unconfirmed" ? s.toast.includes("Could not confirm")
                          : s.toast.includes("still saved"));

await t("matching row confirms", async () =>
  assert.ok(confirmed(await run({ data: [{ id: ID }], error: null }))));
await t("uppercase id confirms", async () =>
  assert.ok(confirmed(await run({ data: [{ id: ID.toUpperCase() }], error: null }))));
await t("wrong-id row reverts unconfirmed", async () =>
  assert.ok(reverted(await run({ data: [{ id: OTHER }], error: null }), "unconfirmed")));
await t("non-object row reverts unconfirmed", async () =>
  assert.ok(reverted(await run({ data: ["x"], error: null }), "unconfirmed")));
await t("two rows revert unconfirmed", async () =>
  assert.ok(reverted(await run({ data: [{ id: ID }, { id: ID }], error: null }), "unconfirmed")));
await t("null result reverts unconfirmed, no throw", async () =>
  assert.ok(reverted(await run(null), "unconfirmed")));
await t("string result reverts unconfirmed", async () =>
  assert.ok(reverted(await run("ok"), "unconfirmed")));
await t("non-array data reverts unconfirmed", async () =>
  assert.ok(reverted(await run({ data: { id: ID }, error: null }), "unconfirmed")));
await t("clean 0-row reverts with still-saved wording", async () =>
  assert.ok(reverted(await run({ data: [], error: null }), "saved")));
await t("error reverts with still-saved wording", async () =>
  assert.ok(reverted(await run({ data: null, error: { message: "x" } }), "saved")));
console.log(`${n}/${n} PASS`);
