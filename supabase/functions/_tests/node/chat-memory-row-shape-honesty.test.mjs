// Chat memory-row shape honesty (2026-12-31 q30 1436): loadMemories'
// recent list trusted memory_embeddings rows completely — null row /
// non-string content threw and aborted the whole list, role was
// interpolated into innerHTML class+text unescaped, an invalid
// created_at rendered "NaNd ago" (null = epoch), and Forget queried
// delete eq(undefined). DB constraints make this latent today. Now
// rows render honestly in place; valid rows byte-identical.
// Run: node supabase/functions/_tests/node/chat-memory-row-shape-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const chat = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };
const s = chat.slice(chat.indexOf("async function loadMemories()"),
  chat.indexOf("$('memorySearch')"));

t("row-shape guards present; no unescaped role interpolation", () => {
  assert.ok(s.includes("typeof mem!=='object'"), "row object guard");
  assert.ok(s.includes("mem.role==='user'||mem.role==='assistant'"), "role whitelist");
  assert.ok(s.includes("typeof mem.content==='string'"), "content string-only");
  assert.ok(s.includes("typeof mem.created_at==='string'"), "date string-only");
  assert.ok(s.includes("'date unavailable'"), "bad date disclosed");
  assert.ok(s.includes("typeof mem.id!=='string'"), "forget id typed");
  assert.ok(!s.includes("'+mem.role+'"), "no raw role interpolation");
  assert.ok(!s.includes("mem.content.length"), "no unguarded content");
  assert.ok(!s.includes("timeAgo(new Date(mem.created_at))"), "no unguarded date");
  assert.ok(!s.includes("return m.role==="), "counts null-safe");
});

const helpers = chat.slice(chat.indexOf("function intelEsc(s)"),
  chat.indexOf("var intelInitialized"));
const statCountSrc = chat.slice(chat.indexOf("function statCount(res)"),
  chat.indexOf("async function loadIntelStats()"));

async function run(rows) {
  const toasts = []; let deleteCalls = 0;
  const mkEl = () => {
    const el = {
      className: "", innerHTML: "", textContent: "", title: "", style: {},
      children: [], listeners: {}, delBtn: null,
      appendChild(c) { this.children.push(c); return c; },
      addEventListener(ev, fn) { this.listeners[ev] = fn; },
      querySelector() { if (!this.delBtn) this.delBtn = mkEl(); return this.delBtn; },
      querySelectorAll() { return []; },
      remove() {},
    };
    return el;
  };
  const els = {};
  const $ = (id) => (els[id] ??= mkEl());
  const supabase = { from: (table) => ({
    select: (cols) => {
      if (table === "profiles")
        return { eq: () => ({ single: async () => ({ data: { memory: {} }, error: null }) }) };
      if (cols === "created_at")
        return { gte: () => ({ order: () => ({ limit: async () => ({ data: [], count: 0, error: null }) }) }) };
      return { order: () => ({ limit: async () => ({ data: rows, error: null }) }) };
    },
    delete: () => { deleteCalls++; return { eq: () => ({ select: async () => ({ data: [{ id: "m1" }], error: null }) }) }; },
  }) };
  const factory = new Function("$", "document", "supabase", "session", "showToast",
    helpers + "\n" + statCountSrc + "\n" + s + "\nreturn loadMemories;");
  const loadMemories = factory($, { createElement: mkEl, createElementNS: mkEl },
    supabase, { user: { id: "u1" } }, (m, k) => toasts.push([m, k]));
  await loadMemories();
  // Sparkline IIFE is fire-and-forget; let it settle before asserting.
  await new Promise((r) => setTimeout(r, 10));
  return { entries: $("memoryList").children, header: $("memoryListHeader").innerHTML,
    toasts, deleteCalls: () => deleteCalls };
}

const valid = { id: "m1", role: "user", content: "likes <AI> & coffee",
  created_at: new Date(Date.now() - 2 * 3600e3).toISOString() };

const v = await run([valid]);
t("valid row renders exact entry and header counts", () => {
  assert.equal(v.entries.length, 1);
  assert.equal(v.entries[0].innerHTML,
    '<div class="intel-mem-who"><span class="intel-mem-role user">user</span>' +
    '<span class="intel-mem-time">2h ago</span>' +
    '<button class="intel-fact-del intel-mem-del" title="Forget this memory">×</button></div>' +
    '<div class="intel-mem-text">likes &lt;AI&gt; &amp; coffee</div>');
  assert.ok(v.header.includes("1 user · 0 assistant (showing 1)"), "header counts");
});

const m = await run([null,
  { id: 42, role: '"><b>admin</b>', content: 42, created_at: "not-a-date" },
  "junk", valid]);
await (async () => { const name = "malformed rows render honestly in place, sibling intact, no throw/markup";
  assert.equal(m.entries.length, 4, "every row kept in place");
  for (const e of m.entries.slice(0, 3)) {
    assert.ok(e.innerHTML.includes('intel-mem-role unknown">unknown<'), "role disclosed unknown");
    assert.ok(e.innerHTML.includes("(memory content unavailable)"), "content disclosed");
    assert.ok(e.innerHTML.includes("date unavailable"), "date disclosed");
  }
  const all = m.entries.map((e) => e.innerHTML).join("");
  assert.ok(!all.includes("<b>admin</b>"), "role markup not rendered");
  assert.ok(!all.includes("NaN"), "no fabricated age");
  assert.equal(m.entries[3].innerHTML, v.entries[0].innerHTML, "valid sibling identical");
  assert.ok(m.header.includes("1 user · 0 assistant (showing 4)"), "counts skip malformed");
  // Forget on a malformed (id-less) entry refuses honestly, no query/dim.
  await m.entries[0].delBtn.listeners.click();
  assert.equal(m.deleteCalls(), 0, "no delete query for malformed id");
  assert.equal(m.entries[0].style.opacity, undefined, "entry not dimmed");
  assert.match(m.toasts.at(-1)[0], /Forget unavailable/);
  n++; console.log(`ok ${n} - ${name}`);
})();

console.log(`chat-memory-row-shape-honesty: ${n}/${n} PASS`);
