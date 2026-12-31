// Chat profile-facts shape honesty (2026-12-31 q30 1536):
// loadMemories trusted profiles.memory shape — a string/array memory
// yielded index-key chips and a mangled delete write-back, a
// number/boolean read as "Nothing learned yet", object/null values
// rendered "[object Object]"/"null" as learned facts, and a thrown
// profiles query aborted the panel on "Loading…". Legit values are
// strings / string arrays (UserMemory). jsonb + single writer make
// this latent today. Now malformed shapes disclose couldn't-load /
// value-unavailable; valid facts unchanged (string[] gains ", ").
// Run: node supabase/functions/_tests/node/chat-profile-facts-shape-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const chat = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };
const s = chat.slice(chat.indexOf("async function loadMemories()"),
  chat.indexOf("$('memorySearch')"));

t("profile-facts shape guards present; no unguarded String(facts[k])", () => {
  assert.ok(s.includes("factsMalformed"), "malformed memory detected");
  assert.ok(s.includes("(value unavailable)"), "bad values disclosed");
  assert.ok(!s.includes("String(facts[k])"), "no unguarded value stringify");
  assert.ok(!s.includes("pr.data.memory)?pr.data.memory"), "no shape-trusting facts");
});

const helpers = chat.slice(chat.indexOf("function intelEsc(s)"),
  chat.indexOf("var intelInitialized"));
const statCountSrc = chat.slice(chat.indexOf("function statCount(res)"),
  chat.indexOf("async function loadIntelStats()"));

async function run(profileReply) {
  const mkEl = () => {
    const el = {
      className: "", innerHTML: "", textContent: "", title: "", style: {},
      children: [], listeners: {}, attrs: {},
      appendChild(c) { this.children.push(c); return c; },
      addEventListener(ev, fn) { this.listeners[ev] = fn; },
      setAttribute(k, v) { this.attrs[k] = v; },
      querySelector() { return mkEl(); },
      querySelectorAll() { return []; },
      remove() {},
    };
    return el;
  };
  const els = {};
  const $ = (id) => (els[id] ??= mkEl());
  let recentAttempted = false;
  const supabase = { from: (table) => ({
    select: (cols) => {
      if (table === "profiles")
        return { eq: () => ({ single: async () => {
          if (profileReply instanceof Error) throw profileReply;
          return profileReply;
        } }) };
      if (cols === "created_at")
        return { gte: () => ({ order: () => ({ limit: async () => ({ data: [], count: 0, error: null }) }) }) };
      recentAttempted = true;
      return { order: () => ({ limit: async () => ({ data: [], error: null }) }) };
    },
  }) };
  const factory = new Function("$", "document", "supabase", "session", "showToast",
    helpers + "\n" + statCountSrc + "\n" + s + "\nreturn loadMemories;");
  const loadMemories = factory($, { createElement: mkEl, createElementNS: mkEl },
    supabase, { user: { id: "u1" } }, () => {});
  await loadMemories();
  await new Promise((r) => setTimeout(r, 10));
  return { grid: $("memoryFactGrid"), recentAttempted };
}

const v = await run({ data: { memory: { name: "Terry", preferences: ["black coffee", "rare wine"] } }, error: null });
t("valid string + string[] facts render exact chips", () => {
  assert.equal(v.grid.children.length, 2);
  assert.ok(v.grid.children[0].innerHTML.includes(">name</span>"));
  assert.ok(v.grid.children[0].innerHTML.includes(">Terry</span>"));
  assert.ok(v.grid.children[1].innerHTML.includes(">black coffee, rare wine</span>"));
});

for (const bad of ["abc", ["a", "b"], 42, true]) {
  const m = await run({ data: { memory: bad }, error: null });
  assert.equal(m.grid.children.length, 0, `no chips for ${JSON.stringify(bad)}`);
  assert.ok(m.grid.innerHTML.includes("Couldn't load what Aethyro has learned"),
    `couldn't-load for ${JSON.stringify(bad)}`);
}
t("string/array/number/boolean memory: couldn't-load, no fabricated chips", () => {});

const mv = await run({ data: { memory: {
  name: "Terry", nested: { x: 1 }, nil: null, num: 7, mixed: ["ok", 3], empty: "",
} }, error: null });
t("malformed values unavailable in place, valid sibling intact", () => {
  assert.equal(mv.grid.children.length, 6);
  const html = mv.grid.children.map((c) => c.innerHTML).join(" ");
  assert.ok(html.includes(">Terry</span>"), "valid fact intact");
  assert.equal((html.match(/\(value unavailable\)/g) || []).length, 5);
  assert.ok(!html.includes("[object Object]") && !html.includes(">null<"));
});

const th = await run(new Error("network down"));
t("thrown profiles query: couldn't-load, recent list still attempted", () => {
  assert.ok(th.grid.innerHTML.includes("Couldn't load what Aethyro has learned"));
  assert.equal(th.recentAttempted, true);
});

console.log(`chat-profile-facts-shape-honesty: ${n}/${n} PASS`);
