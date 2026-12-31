// Chat workspace-context shape honesty (2026-12-31 q30 1606):
// loadWorkspaceContext trusted profiles.workspace_context shape — a
// non-string truthy value was stored as the context with unknown=false,
// so the modal coerced it ("[object Object]") with Save enabled and
// saving overwrote the original; a non-object row read as confirmed
// empty (nudge + blind overwrite). Column is text CHECK <=2000, so
// this is latent today. Now malformed shapes take the existing
// couldn't-load path: prior value kept, no nudge, saving paused.
// Run: node supabase/functions/_tests/node/chat-workspace-context-shape-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const chat = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };
const s = chat.slice(chat.indexOf("/* ── Workspace Context ── */"),
  chat.indexOf("/* ── Referral ── */"));

t("shape guards present; no shape-trusting assignment", () => {
  assert.ok(s.includes("typeof wc!=='string'"), "non-string context rejected");
  assert.ok(s.includes("Array.isArray(r.data)"), "non-object row rejected");
  assert.ok(!s.includes("r.data.workspace_context) ? r.data.workspace_context"),
    "no shape-trusting assignment");
});

function run(replies) {
  const mkEl = () => {
    const el = {
      className: "", innerHTML: "", textContent: "", title: "", value: "",
      disabled: false, style: {}, children: [], listeners: {},
      classList: { _s: new Set(),
        add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); },
        toggle(c, on) { on ? this._s.add(c) : this._s.delete(c); },
        contains(c) { return this._s.has(c); } },
      appendChild(c) { this.children.push(c); return c; },
      addEventListener(ev, fn) { this.listeners[ev] = fn; },
      querySelector() { return null; },
      focus() {}, remove() {},
    };
    return el;
  };
  const els = {};
  const $ = (id) => (els[id] ??= mkEl());
  const queue = replies.slice();
  const supabase = { from: () => ({ select: () => ({ eq: () => ({
    single: async () => queue.shift(),
  }) }) }) };
  const factory = new Function("$", "document", "supabase", "session", "showToast",
    s + "\nreturn { loadWorkspaceContext, openWorkspaceModal," +
    " state: () => ({ ctx: workspaceContext, unknown: workspaceContextUnknown }) };");
  const api = factory($, { createElement: mkEl, querySelector: () => null },
    supabase, { user: { id: "u1" } }, () => {});
  return { api, $ };
}

{
  const { api, $ } = run([{ data: { workspace_context: "I build Aethyro." }, error: null }]);
  await api.loadWorkspaceContext();
  await api.openWorkspaceModal();
  t("valid string: exact context, active, modal value verbatim", () => {
    assert.deepEqual(api.state(), { ctx: "I build Aethyro.", unknown: false });
    assert.ok($("workspaceBtn").classList.contains("active"));
    assert.equal($("workspaceInput").value, "I build Aethyro.");
    assert.equal($("wmSave").disabled, false);
    assert.equal($("emptyState").children.length, 0, "no nudge");
  });
}

for (const reply of [
  { data: { workspace_context: null }, error: null },
  { data: { workspace_context: "" }, error: null },
  { data: {}, error: null },
  { data: null, error: { code: "PGRST116" } },
]) {
  const { api, $ } = run([reply]);
  await api.loadWorkspaceContext();
  assert.deepEqual(api.state(), { ctx: null, unknown: false },
    `confirmed empty for ${JSON.stringify(reply)}`);
  assert.equal($("emptyState").children.length, 1, "nudge on confirmed empty");
}
t("null/empty/missing/PGRST116: confirmed empty, nudge shown", () => {});

for (const reply of [
  { data: { workspace_context: { x: 1 } }, error: null },
  { data: { workspace_context: ["a", "b"] }, error: null },
  { data: { workspace_context: 42 }, error: null },
  { data: { workspace_context: true }, error: null },
  { data: "oops", error: null },
  { data: ["oops"], error: null },
]) {
  const { api, $ } = run([reply, reply]); // load, then modal retry load
  await api.loadWorkspaceContext();
  assert.deepEqual(api.state(), { ctx: null, unknown: true },
    `unknown for ${JSON.stringify(reply)}`);
  assert.ok($("workspaceBtn").title.includes("could not load"), "title notes failure");
  assert.equal($("emptyState").children.length, 0, "no nudge while unknown");
  await api.openWorkspaceModal();
  assert.equal($("workspaceInput").value, "", "no coerced value in modal");
  assert.ok($("wmStatus").textContent.includes("saving is paused"), "status disclosed");
  assert.equal($("wmSave").disabled, true, "save paused");
}
t("non-string context / non-object row: couldn't-load, saving paused", () => {});

{
  const bad = { data: { workspace_context: { x: 1 } }, error: null };
  const { api, $ } = run([
    { data: { workspace_context: "Keep me." }, error: null }, bad, bad,
  ]);
  await api.loadWorkspaceContext();
  await api.loadWorkspaceContext();
  await api.openWorkspaceModal();
  t("malformed reload keeps prior value, modal shows it, save paused", () => {
    assert.deepEqual(api.state(), { ctx: "Keep me.", unknown: true });
    assert.equal($("workspaceInput").value, "Keep me.");
    assert.equal($("wmSave").disabled, true);
  });
}

console.log(`chat-workspace-context-shape-honesty: ${n}/${n} PASS`);
