// Chat share mint-race honesty (2026-12-31 q30 1806): select-then-mint
// was not atomic — two tabs sharing concurrently both read
// share_token=null, both minted, the second UPDATE overwrote the
// first, and the first tab copied a dead link claiming success. The
// mint now fills only an empty slot (.is null); 0 rows means another
// tab minted first and its token is adopted. The copied token is the
// one confirmed stored, and a malformed existing token fails instead
// of being overwritten or coerced into the URL.
// Run: node supabase/functions/_tests/node/chat-share-mint-race-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const chat = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };
const s = chat.slice(chat.indexOf("/* ── Share conversation ── */"),
  chat.indexOf("/* Show share button"));

t("mint fills only empty slot, stored token confirmed", () => {
  assert.ok(s.includes(".is('share_token',null)"), "conditional mint");
  assert.ok(s.includes("typeof upd.data[0].share_token!=='string'"),
    "returned token shape-checked");
  assert.ok(s.includes("typeof existing.data.share_token!=='string'"),
    "existing token shape-checked");
});

function run({ selects, update, clipboardOk = true }) {
  const btn = { disabled: false, textContent: "↗ Share", style: {},
    listeners: {}, addEventListener(ev, fn) { this.listeners[ev] = fn; } };
  const $ = (id) => (id === "shareBtn" ? btn : null);
  const toasts = [], copies = [], prompts = [], calls = [];
  let si = 0;
  const supabase = { from: () => ({
    select: () => ({ eq: () => ({ single: async () => {
      calls.push("select"); return selects[si++]; } }) }),
    update: (row) => ({ eq: () => ({ is: (col, val) => ({
      select: async () => {
        calls.push(["update", row.share_token, col, val]); return update;
      } }) }) }),
  }) };
  const factory = new Function("$", "currentConvId", "supabase",
    "showToast", "crypto", "navigator", "location", "window",
    "setTimeout", s);
  factory($, "conv1", supabase,
    (msg, kind) => toasts.push([msg, kind]),
    { randomUUID: () => "minted-uuid" },
    { clipboard: { writeText: async (v) => {
      if (!clipboardOk) throw new Error("denied"); copies.push(v); } } },
    { origin: "https://aethyro.com" },
    { prompt: (m, v) => prompts.push([m, v]) },
    () => 0);
  const click = async () => { await btn.listeners.click(); };
  return { btn, toasts, copies, prompts, calls, click };
}
const url = (tok) => `https://aethyro.com/app/share.html?t=${tok}`;

{ // concurrent mint: update fills nothing, adopt other tab's token
  const r = run({ selects: [
      { data: { share_token: null }, error: null },
      { data: { share_token: "other-tab-token" }, error: null }],
    update: { data: [], error: null } });
  await r.click();
  t("concurrent mint: copies other tab's token, conditional update", () => {
    assert.deepEqual(r.copies, [url("other-tab-token")]);
    assert.deepEqual(r.calls.filter(Array.isArray),
      [["update", "minted-uuid", "share_token", null]]);
    assert.deepEqual(r.toasts, [["Share link copied to clipboard", "ok"]]);
  });
}
for (const again of [{ data: { share_token: null }, error: null },
    { data: null, error: { message: "boom" } },
    { data: { share_token: { x: 1 } }, error: null }]) {
  const r = run({ selects: [
      { data: { share_token: null }, error: null }, again],
    update: { data: [], error: null } });
  await r.click();
  assert.deepEqual(r.copies, [], "no copy when no token confirmed");
  assert.deepEqual(r.toasts, [["Could not create share link", "err"]]);
  assert.equal(r.btn.disabled, false);
}
t("0-row mint + no adoptable token: error, zero copies", () => {});

{ // returned token differs: copy the stored one, not the guess
  const r = run({ selects: [{ data: { share_token: null }, error: null }],
    update: { data: [{ share_token: "stored-token" }], error: null } });
  await r.click();
  t("returned token is authoritative over minted guess", () => {
    assert.deepEqual(r.copies, [url("stored-token")]);
  });
}
for (const row of [{}, { share_token: null }, { share_token: 42 }]) {
  const r = run({ selects: [{ data: { share_token: null }, error: null }],
    update: { data: [row], error: null } });
  await r.click();
  assert.deepEqual(r.copies, [], "no copy of unconfirmed token");
  assert.deepEqual(r.toasts, [["Could not create share link", "err"]]);
}
t("unconfirmed returned token: error, zero copies", () => {});

{ // malformed existing token: fail, never mint over it
  const r = run({ selects: [
      { data: { share_token: { x: 1 } }, error: null }],
    update: { data: [{ share_token: "minted-uuid" }], error: null } });
  await r.click();
  t("malformed existing token: error, no mint, no copy", () => {
    assert.deepEqual(r.copies, []);
    assert.deepEqual(r.calls, ["select"]);
    assert.deepEqual(r.toasts, [["Could not create share link", "err"]]);
  });
}
{ // happy paths unchanged
  const r = run({ selects: [
      { data: { share_token: "existing-token" }, error: null }],
    update: null });
  await r.click();
  assert.deepEqual(r.copies, [url("existing-token")]);
  const r2 = run({ selects: [{ data: { share_token: null }, error: null }],
    update: { data: [{ share_token: "minted-uuid" }], error: null } });
  await r2.click();
  assert.deepEqual(r2.copies, [url("minted-uuid")]);
  const r3 = run({ selects: [
      { data: { share_token: "existing-token" }, error: null }],
    update: null, clipboardOk: false });
  await r3.click();
  t("existing/fresh/clipboard-refusal paths unchanged", () => {
    assert.deepEqual(r3.copies, []);
    assert.deepEqual(r3.prompts,
      [["Copy your share link:", url("existing-token")]]);
    assert.deepEqual(r3.toasts, []);
  });
}
console.log(`chat-share-mint-race-honesty: ${n}/${n} PASS`);
