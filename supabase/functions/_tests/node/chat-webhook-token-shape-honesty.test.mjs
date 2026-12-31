// Chat webhook-token shape honesty (2026-12-31 q30 1706):
// openWebhookModal trusted routine_webhooks.token shape — a non-string
// truthy token coerced into a ?token=[object Object] URL presented as
// live, and a returned row with a missing/empty token (or non-object
// row) fell into the insert path, attempting a second token for a
// webhook that exists. Insert-return token likewise, and null insert
// data threw, sticking the modal on Loading. Column is text NOT NULL,
// so this is latent today. Now only a null row may insert; malformed
// shapes take the existing couldn't-load / could-not-create paths.
// Run: node supabase/functions/_tests/node/chat-webhook-token-shape-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const chat = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };
const s = chat.slice(chat.indexOf("/* ── Routine webhook modal ── */"),
  chat.indexOf("/* ── Tool call card rendering ── */"));

t("shape guards present; no shape-trusting token reads", () => {
  assert.ok(s.includes("typeof r.data.token!=='string'"),
    "existing-row token type checked");
  assert.ok(s.includes("Array.isArray(r.data)"), "non-object row rejected");
  assert.ok(s.includes("typeof token!=='string'||!token"),
    "insert-return token type checked");
  assert.ok(!s.includes("var token=r.data&&r.data.token"),
    "no shape-trusting assignment");
  assert.ok(!s.includes("token=ins.data.token;"),
    "no unguarded insert-data deref");
});

function run(selectReply, insertReply) {
  const mkEl = () => ({
    className: "", innerHTML: "", textContent: "", title: "", value: "",
    disabled: false, style: {}, children: [], listeners: {},
    classList: { _s: new Set(),
      add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); },
      toggle(c, on) { on ? this._s.add(c) : this._s.delete(c); },
      contains(c) { return this._s.has(c); } },
    appendChild(c) { this.children.push(c); return c; },
    addEventListener(ev, fn) { this.listeners[ev] = fn; },
    querySelector() { return null; },
    focus() {}, select() {}, remove() {},
  });
  const els = {};
  const $ = (id) => (els[id] ??= mkEl());
  const toasts = [];
  let inserts = 0;
  const supabase = { from: () => ({
    select: () => ({ eq: () => ({ maybeSingle: async () => selectReply }) }),
    insert: () => { inserts++; return { select: () => ({
      single: async () => insertReply }) }; },
  }) };
  const factory = new Function("$", "supabase", "showToast",
    "copyTextHonest", "window",
    s + "\nreturn { openWebhookModal };");
  const api = factory($, supabase,
    (msg, kind) => toasts.push([msg, kind]), async () => true,
    { AETHYRO_FN_URL: "https://fn.example" });
  return { api, $, toasts, inserts: () => inserts };
}

{
  const { api, $, toasts, inserts } = run(
    { data: { token: "abc123" }, error: null }, null);
  await api.openWebhookModal("r1");
  t("valid existing token: exact URL, no insert", () => {
    assert.equal($("webhookLinkInput").value,
      "https://fn.example/webhook-routine-trigger?token=abc123");
    assert.equal(inserts(), 0);
    assert.deepEqual(toasts, []);
    assert.ok($("webhookModal").classList.contains("show"));
  });
}

{
  const { api, $, inserts } = run(
    { data: null, error: null },
    { data: { token: "new456" }, error: null });
  await api.openWebhookModal("r1");
  t("confirmed absent + valid insert: exact URL, one insert", () => {
    assert.equal($("webhookLinkInput").value,
      "https://fn.example/webhook-routine-trigger?token=new456");
    assert.equal(inserts(), 1);
  });
}

for (const reply of [
  { data: { token: { x: 1 } }, error: null },
  { data: { token: ["a", "b"] }, error: null },
  { data: { token: 42 }, error: null },
  { data: { token: true }, error: null },
  { data: { token: "" }, error: null },
  { data: { token: null }, error: null },
  { data: {}, error: null },
  { data: "oops", error: null },
  { data: ["oops"], error: null },
]) {
  const { api, $, toasts, inserts } = run(reply,
    { data: { token: "minted" }, error: null });
  await api.openWebhookModal("r1");
  assert.equal(inserts(), 0, `no insert over existing row ${JSON.stringify(reply)}`);
  assert.deepEqual(toasts,
    [["Could not load that webhook — try again.", "err"]]);
  assert.ok(!$("webhookModal").classList.contains("show"), "modal closed");
  assert.ok(!$("webhookLinkInput").value.includes("?token="),
    "no coerced webhook URL");
}
t("malformed existing row: couldn't-load, closed, never inserts", () => {});

for (const ins of [
  { data: { token: { x: 1 } }, error: null },
  { data: { token: 42 }, error: null },
  { data: { token: "" }, error: null },
  { data: {}, error: null },
  { data: null, error: null },
  { data: "oops", error: null },
]) {
  const { api, $, toasts, inserts } = run(
    { data: null, error: null }, ins);
  await api.openWebhookModal("r1");
  assert.equal(inserts(), 1);
  assert.deepEqual(toasts, [["Could not create webhook", "err"]],
    `could-not-create for ${JSON.stringify(ins)}`);
  assert.ok(!$("webhookModal").classList.contains("show"), "modal closed");
  assert.ok(!$("webhookLinkInput").value.includes("?token="),
    "no coerced webhook URL");
}
t("malformed insert return: could-not-create, closed, no URL", () => {});

{
  const { api, $, toasts, inserts } = run(
    { data: null, error: { message: "boom" } }, null);
  await api.openWebhookModal("r1");
  t("select error unchanged: couldn't-load, no insert", () => {
    assert.equal(inserts(), 0);
    assert.deepEqual(toasts,
      [["Could not load that webhook — try again.", "err"]]);
    assert.ok(!$("webhookModal").classList.contains("show"));
  });
}

console.log(`chat-webhook-token-shape-honesty: ${n}/${n} PASS`);
