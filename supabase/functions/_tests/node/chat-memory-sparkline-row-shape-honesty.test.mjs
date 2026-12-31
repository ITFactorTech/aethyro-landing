// Chat memory-sparkline row-shape honesty (2026-12-31 q30 1506):
// loadMemories' sparkline did r.created_at.slice(0,10) unguarded — a
// null row / non-string date threw in the fire-and-forget IIFE leaving
// "no memory activity yet" as a false claim; invalid/out-of-window
// dates silently vanished from the chart while the total counted them;
// all-malformed rendered a flat line as real. DB timestamptz makes
// this latent today. Now uncharted rows are disclosed; valid identical.
// Run: node supabase/functions/_tests/node/chat-memory-sparkline-row-shape-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const chat = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };
const s = chat.slice(chat.indexOf("async function loadMemories()"),
  chat.indexOf("$('memorySearch')"));

t("sparkline row-shape guards present; no unguarded slice", () => {
  assert.ok(s.includes("typeof r.created_at==='string'"), "date string-only");
  assert.ok(s.includes("sparkUncharted"), "uncharted counted");
  assert.ok(s.includes("not charted (unreadable or out-of-range date)"), "uncharted disclosed");
  assert.ok(!s.includes("var d=r.created_at.slice"), "no unguarded created_at slice");
});

const helpers = chat.slice(chat.indexOf("function intelEsc(s)"),
  chat.indexOf("var intelInitialized"));
const statCountSrc = chat.slice(chat.indexOf("function statCount(res)"),
  chat.indexOf("async function loadIntelStats()"));

async function run(sparkRows, count) {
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
  const supabase = { from: (table) => ({
    select: (cols) => {
      if (table === "profiles")
        return { eq: () => ({ single: async () => ({ data: { memory: {} }, error: null }) }) };
      if (cols === "created_at")
        return { gte: () => ({ order: () => ({ limit: async () => ({ data: sparkRows, count, error: null }) }) }) };
      return { order: () => ({ limit: async () => ({ data: [], error: null }) }) };
    },
  }) };
  const factory = new Function("$", "document", "supabase", "session", "showToast",
    helpers + "\n" + statCountSrc + "\n" + s + "\nreturn loadMemories;");
  const loadMemories = factory($, { createElement: mkEl, createElementNS: mkEl },
    supabase, { user: { id: "u1" } }, () => {});
  await loadMemories();
  await new Promise((r) => setTimeout(r, 10));
  return { svg: $("memSparkSvg"), empty: $("memSparkEmpty"),
    total: $("memSparkTotal").textContent, labels: $("memSparkLabels").innerHTML };
}

const now = new Date().toISOString();
const yesterday = new Date(Date.now() - 86400000).toISOString();

const v = await run([{ created_at: now }, { created_at: yesterday }], 2);
t("valid rows chart with exact total and labels", () => {
  assert.equal(v.svg.children.length, 2, "fill + line appended");
  assert.equal(v.total, "2 memories");
  assert.equal(v.empty.style.display, "none");
  assert.ok(v.labels.endsWith("<span>today</span>"), "labels intact");
});

const future = new Date(Date.now() + 10 * 86400000).toISOString();
const m = await run([null, { created_at: 123 }, { created_at: "not-a-date" },
  { created_at: future }, { created_at: now }], 5);
t("malformed/out-of-range rows disclosed as not charted, valid still charted", () => {
  assert.equal(m.svg.children.length, 2, "chart still renders");
  assert.equal(m.total,
    "5 memories · 4 not charted (unreadable or out-of-range date)");
  assert.equal(m.empty.style.display, "none");
});

const a = await run([null, "junk", { created_at: "2026-13-45T00:00:00Z" }], 3);
t("all-malformed rows show couldn't-load, no flat line, no total", () => {
  assert.equal(a.svg.children.length, 0, "no fabricated line");
  assert.equal(a.empty.textContent, "couldn't load memory activity");
  assert.equal(a.total, "");
});

console.log(`chat-memory-sparkline-row-shape-honesty: ${n}/${n} PASS`);
