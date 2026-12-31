// Chat webhook copy-load honesty (2026-12-31 q30 1736):
// openWebhookModal showed "Loading…" with webhookCopyBtn enabled and
// its handler copying the input unguarded — clicking Copy URL during
// load copied the literal "Loading…" and showed "Copied!", sending a
// non-URL into whatever system the user pasted it into. The referral
// modal already disables Copy until loaded and guards its handler.
// Now webhook Copy is disabled until the exact ?token= URL is written
// and the handler refuses any non-URL placeholder with an err toast.
// Run: node supabase/functions/_tests/node/chat-webhook-copy-load-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const chat = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };
const s = chat.slice(chat.indexOf("/* ── Routine webhook modal ── */"),
  chat.indexOf("/* ── Tool call card rendering ── */"));

t("copy disabled on load, enabled only with URL, handler guarded", () => {
  assert.ok(s.includes("$('webhookCopyBtn').disabled=true"),
    "disabled while Loading");
  assert.ok(s.includes("$('webhookCopyBtn').disabled=false"),
    "enabled after URL written");
  assert.ok(s.includes(
    "val.indexOf('/webhook-routine-trigger?token=')===-1"),
    "handler refuses placeholders");
  assert.ok(s.includes("Your webhook URL hasn't loaded"),
    "guard toast present");
});

function run(selectReply, copyOk = true) {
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
  const toasts = [], copies = [];
  const supabase = { from: () => ({
    select: () => ({ eq: () => ({ maybeSingle: () => selectReply }) }),
    insert: () => ({ select: () => ({
      single: async () => ({ data: { token: "new456" }, error: null }) }) }),
  }) };
  const factory = new Function("$", "supabase", "showToast",
    "copyTextHonest", "window", "setTimeout",
    s + "\nreturn { openWebhookModal };");
  const api = factory($, supabase,
    (msg, kind) => toasts.push([msg, kind]),
    async (val) => { copies.push(val); return copyOk; },
    { AETHYRO_FN_URL: "https://fn.example" }, () => 0);
  const clickCopy = async () => {
    $("webhookCopyBtn").listeners.click();
    await new Promise((r) => setImmediate(r));
  };
  return { api, $, toasts, copies, clickCopy };
}

{
  let resolveSelect;
  const pending = new Promise((r) => { resolveSelect = r; });
  const { api, $ } = run(pending);
  const opening = api.openWebhookModal("r1");
  t("during load: Loading placeholder, Copy disabled", () => {
    assert.equal($("webhookLinkInput").value, "Loading…");
    assert.equal($("webhookCopyBtn").disabled, true);
    assert.ok($("webhookModal").classList.contains("show"));
  });
  resolveSelect({ data: { token: "abc123" }, error: null });
  await opening;
  assert.equal($("webhookLinkInput").value,
    "https://fn.example/webhook-routine-trigger?token=abc123");
  assert.equal($("webhookCopyBtn").disabled, false);
}

for (const val of ["Loading…", "", "https://fn.example/other",
  "Couldn't load your webhook"]) {
  const { $, toasts, copies, clickCopy } = run(
    { data: { token: "abc123" }, error: null });
  $("webhookLinkInput").value = val;
  $("webhookCopyBtn").textContent = "Copy URL";
  await clickCopy();
  assert.deepEqual(copies, [], `no copy of placeholder ${JSON.stringify(val)}`);
  assert.deepEqual(toasts,
    [["Your webhook URL hasn't loaded — reopen to retry", "err"]]);
  assert.equal($("webhookCopyBtn").textContent, "Copy URL",
    "label never claims Copied");
}
t("placeholder values: guard toast, zero copy attempts", () => {});

{
  const { api, $, copies, clickCopy } = run(
    { data: { token: "abc123" }, error: null });
  await api.openWebhookModal("r1");
  await clickCopy();
  t("valid URL: exact copy, Copied label", () => {
    assert.deepEqual(copies,
      ["https://fn.example/webhook-routine-trigger?token=abc123"]);
    assert.equal($("webhookCopyBtn").textContent, "Copied!");
  });
}

{
  const { api, $, copies, clickCopy } = run(
    { data: { token: "abc123" }, error: null }, false);
  await api.openWebhookModal("r1");
  await clickCopy();
  t("copy failure unchanged: Copy failed, exact value attempted", () => {
    assert.deepEqual(copies,
      ["https://fn.example/webhook-routine-trigger?token=abc123"]);
    assert.equal($("webhookCopyBtn").textContent, "Copy failed");
  });
}

{
  const { api, $, toasts, copies, clickCopy } = run(
    { data: null, error: { message: "boom" } });
  await api.openWebhookModal("r1");
  await clickCopy();
  t("select error: closed, Copy never enabled, click still guarded", () => {
    assert.ok(!$("webhookModal").classList.contains("show"));
    assert.equal($("webhookCopyBtn").disabled, true);
    assert.deepEqual(copies, []);
    assert.deepEqual(toasts, [
      ["Could not load that webhook — try again.", "err"],
      ["Your webhook URL hasn't loaded — reopen to retry", "err"],
    ]);
  });
}

console.log(`chat-webhook-copy-load-honesty: ${n}/${n} PASS`);
