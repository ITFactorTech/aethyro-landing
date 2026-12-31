// Chat referral-code shape honesty (2026-12-31 q30 1636):
// loadReferralCode trusted referral_codes.code shape — a non-string
// truthy value was stored with unknown=false, so the modal rendered
// and copied https://aethyro.com/?ref=[object Object] as a working
// link; a non-object row read as confirmed-absent. Column is
// text NOT NULL, so this is latent today. Now malformed shapes take
// the existing couldn't-load path: prior code kept, Copy disabled.
// Run: node supabase/functions/_tests/node/chat-referral-code-shape-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const chat = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };
const s = chat.slice(chat.indexOf("/* ── Referral ── */"),
  chat.indexOf("/* ── Routine webhook modal ── */"));

t("shape guards present; no shape-trusting assignment", () => {
  assert.ok(s.includes("typeof rc!=='string'"), "non-string code rejected");
  assert.ok(s.includes("Array.isArray(r.data)"), "non-object row rejected");
  assert.ok(!s.includes("userReferralCode=(r.data&&r.data.code)||null"),
    "no shape-trusting assignment");
});

function run(replies) {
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
  const queue = replies.slice();
  const supabase = { from: () => ({ select: () => ({ eq: () => ({
    single: async () => queue.shift(),
  }) }) }) };
  const factory = new Function("$", "supabase", "session", "showToast",
    "copyTextHonest", "refreshBalance",
    s + "\nreturn { loadReferralCode, openReferralModal," +
    " state: () => ({ code: userReferralCode, unknown: referralCodeUnknown }) };");
  const api = factory($, supabase, { user: { id: "u1" } },
    () => {}, async () => true, async () => {});
  return { api, $ };
}

{
  const { api, $ } = run([{ data: { code: "ABCD1234" }, error: null }]);
  await api.openReferralModal();
  t("valid string: exact link, Copy enabled", () => {
    assert.deepEqual(api.state(), { code: "ABCD1234", unknown: false });
    assert.equal($("refLinkInput").value, "https://aethyro.com/?ref=ABCD1234");
    assert.equal($("refCopyBtn").disabled, false);
  });
}

for (const reply of [
  { data: { code: null }, error: null },
  { data: { code: "" }, error: null },
  { data: {}, error: null },
  { data: null, error: { code: "PGRST116" } },
]) {
  const { api, $ } = run([reply]);
  await api.openReferralModal();
  assert.deepEqual(api.state(), { code: null, unknown: false },
    `confirmed absent for ${JSON.stringify(reply)}`);
  assert.equal($("refLinkInput").value,
    "No referral code found for this account yet");
  assert.equal($("refCopyBtn").disabled, true);
}
t("null/empty/missing/PGRST116: confirmed absent, Copy disabled", () => {});

for (const reply of [
  { data: { code: { x: 1 } }, error: null },
  { data: { code: ["a", "b"] }, error: null },
  { data: { code: 42 }, error: null },
  { data: { code: true }, error: null },
  { data: "oops", error: null },
  { data: ["oops"], error: null },
]) {
  const { api, $ } = run([reply]);
  await api.openReferralModal();
  assert.deepEqual(api.state(), { code: null, unknown: true },
    `unknown for ${JSON.stringify(reply)}`);
  assert.ok($("refLinkInput").value.includes("Couldn't load"),
    "couldn't-load disclosed");
  assert.ok(!$("refLinkInput").value.includes("?ref="),
    "no coerced referral link");
  assert.equal($("refCopyBtn").disabled, true);
}
t("non-string code / non-object row: couldn't-load, Copy disabled", () => {});

{
  const { api, $ } = run([
    { data: { code: "KEEPME42" }, error: null },
    { data: { code: { x: 1 } }, error: null },
  ]);
  await api.loadReferralCode();
  await api.loadReferralCode();
  await api.openReferralModal();
  t("malformed reload keeps prior valid code and its link", () => {
    assert.deepEqual(api.state(), { code: "KEEPME42", unknown: true });
    assert.equal($("refLinkInput").value, "https://aethyro.com/?ref=KEEPME42");
    assert.equal($("refCopyBtn").disabled, false);
  });
}

console.log(`chat-referral-code-shape-honesty: ${n}/${n} PASS`);
