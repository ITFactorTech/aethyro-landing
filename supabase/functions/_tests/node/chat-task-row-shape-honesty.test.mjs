// Chat task-row shape honesty (2026-12-31 q30 1336): loadTasks trusted
// agent_tasks rows completely — null row / non-string goal / non-string
// result threw and aborted the whole list, status and credits_used were
// interpolated into innerHTML unescaped, and an invalid created_at
// rendered "NaNd ago". DB constraints make this latent today. Now rows
// render honestly in place; valid rows byte-identical.
// Run: node supabase/functions/_tests/node/chat-task-row-shape-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const chat = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };
const s = chat.slice(chat.indexOf("var taskPollTimer"), chat.indexOf("async function uploadDocument"));

t("row-shape guards present; no unescaped status/credits interpolation", () => {
  assert.ok(s.includes("t&&typeof t==='object'"), "hasRunning guards rows");
  assert.ok(s.includes("['pending','running','completed','failed'].indexOf(task.status)"), "status whitelist");
  assert.ok(s.includes("typeof task.goal==='string'"), "goal string-only");
  assert.ok(s.includes("typeof task.result==='string'"), "result string-only");
  assert.ok(s.includes("Number.isInteger(task.credits_used)"), "credits integer-only");
  assert.ok(s.includes("'date unavailable'"), "bad date disclosed");
  assert.ok(s.includes("typeof task.id!=='string'"), "steps id typed");
  assert.ok(!s.includes("'+task.status+'"), "no raw status interpolation");
  assert.ok(!s.includes("'+task.credits_used+'"), "no raw credits interpolation");
  assert.ok(!s.includes("intelEsc(task.goal)"), "no unguarded goal escape");
  assert.ok(!s.includes("task.result.slice"), "no unguarded result slice");
});

const esc = chat.match(/function intelEsc\(s\)\{[^}]*\}/);
assert.ok(esc, "intelEsc found");
const intelEsc = new Function(esc[0] + "; return intelEsc;")();

async function run(rows) {
  const toasts = []; let fromCalls = 0;
  const mkEl = () => ({
    className: "", innerHTML: "", textContent: "", style: {}, children: [], listeners: {},
    appendChild(c) { this.children.push(c); return c; },
    querySelector: () => null,
    addEventListener(ev, fn) { this.listeners[ev] = fn; },
    remove() {},
  });
  const list = mkEl();
  const intelBtn = { querySelector: () => null, appendChild() {} };
  const $ = (id) => (id === "taskList" ? list : intelBtn);
  const supabase = { from: () => { fromCalls++; return {
    select: () => ({ order: () => ({ limit: async () => ({ data: rows }) }) }),
  }; } };
  const factory = new Function("$", "document", "supabase", "intelEsc", "timeAgo",
    "renderMarkdown", "showToast", "statCount", "closeIntelPanel",
    "clearTimeout", "setTimeout",
    s + "\nreturn loadTasks;");
  const loadTasks = factory($, { createElement: mkEl }, supabase, intelEsc,
    () => "2h ago", (x) => "MD(" + x + ")",
    (m, k) => toasts.push([m, k]), () => null, () => {}, () => {}, () => 0);
  await loadTasks();
  return { cards: list.children, toasts, fromCalls: () => fromCalls };
}

const valid = { id: "t1", goal: "Research <AI>", status: "completed",
  result: "Done **well**", credits_used: 12, created_at: "2026-12-31T00:00:00Z" };

const v = await run([valid]);
t("valid row renders exact card with result actions", () => {
  assert.equal(v.cards.length, 1);
  assert.equal(v.cards[0].innerHTML,
    '<div class="intel-card-title">Research &lt;AI&gt;</div>' +
    '<div class="intel-card-meta"><span class="intel-status completed">completed</span> · 2h ago' +
    ' · <span style="color:var(--orange)">12 cr</span></div>' +
    '<div class="intel-card-result">MD(Done **well**)</div>');
  assert.equal(v.cards[0].children[0].children.length, 3, "Steps + Full result + Use in chat");
});

const m = await run([null,
  { id: 42, goal: 42, status: '<img src=x onerror="pwn()">', result: 42,
    credits_used: "<b>999</b>", created_at: "not-a-date" },
  "junk", valid]);
await (async () => { const name = "malformed rows render honestly in place, sibling intact, no throw/markup";
  assert.equal(m.cards.length, 4, "every row kept in place");
  for (const card of m.cards.slice(0, 3)) {
    assert.ok(card.innerHTML.includes("(task goal unavailable)"), "goal disclosed");
    assert.ok(card.innerHTML.includes('intel-status unknown">unknown<'), "status unknown");
    assert.ok(card.innerHTML.includes("date unavailable"), "date disclosed");
    assert.ok(!card.innerHTML.includes(" cr</span>"), "no fake credits");
    assert.ok(!card.innerHTML.includes("intel-card-result"), "no fake result");
    assert.equal(card.children[0].children.length, 1, "Steps only");
  }
  const all = m.cards.map((c) => c.innerHTML).join("");
  assert.ok(!all.includes("<img"), "status markup not rendered");
  assert.ok(!all.includes("<b>999</b>"), "credits markup not rendered");
  assert.ok(!all.includes("NaN"), "no fabricated age");
  assert.equal(m.cards[3].innerHTML, v.cards[0].innerHTML, "valid sibling identical");
  // Steps on a malformed (id-less) card refuses honestly, no query.
  const before = m.fromCalls();
  await m.cards[0].children[0].children[0].listeners.click();
  assert.equal(m.fromCalls(), before, "no steps query for malformed id");
  assert.match(m.toasts.at(-1)[0], /Steps unavailable/);
  n++; console.log(`ok ${n} - ${name}`);
})();

console.log(`chat-task-row-shape-honesty: ${n}/${n} PASS`);
