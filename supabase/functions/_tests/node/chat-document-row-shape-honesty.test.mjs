// Chat document-row shape honesty (2026-12-31 q30 1406): loadDocuments
// trusted user_documents rows completely — null row / non-string
// name/file_type threw and aborted the whole list, chunk_count was
// interpolated into innerHTML unescaped, size_bytes was untyped, an
// invalid created_at rendered "NaNd ago", and Remove queried
// delete eq(undefined). DB constraints make this latent today. Now
// rows render honestly in place; valid rows byte-identical.
// Run: node supabase/functions/_tests/node/chat-document-row-shape-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const chat = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };
const s = chat.slice(chat.indexOf("async function loadDocuments()"),
  chat.indexOf("function populateChainSelect"));

t("row-shape guards present; no unescaped chunk_count interpolation", () => {
  assert.ok(s.includes("typeof doc!=='object'"), "row object guard");
  assert.ok(s.includes("typeof doc.name==='string'"), "name string-only");
  assert.ok(s.includes("typeof doc.file_type==='string'"), "file_type string-only");
  assert.ok(s.includes("Number.isInteger(doc.size_bytes)"), "size integer-only");
  assert.ok(s.includes("Number.isInteger(doc.chunk_count)"), "chunks integer-only");
  assert.ok(s.includes("'date unavailable'"), "bad date disclosed");
  assert.ok(s.includes("typeof doc.id!=='string'"), "remove id typed");
  assert.ok(!s.includes("'+doc.chunk_count+'"), "no raw chunk interpolation");
  assert.ok(!s.includes("intelEsc(doc.name)"), "no unguarded name escape");
  assert.ok(!s.includes("fmtBytes(doc.size_bytes)"), "no untyped size");
  assert.ok(!s.includes("timeAgo(new Date(doc.created_at))"), "no unguarded date");
});

const helpers = chat.slice(chat.indexOf("function intelEsc(s)"),
  chat.indexOf("var intelInitialized"));

async function run(rows) {
  const toasts = []; let fromCalls = 0; let confirmCalls = 0;
  const mkEl = () => ({
    className: "", innerHTML: "", textContent: "", style: {}, children: [], listeners: {},
    appendChild(c) { this.children.push(c); return c; },
    addEventListener(ev, fn) { this.listeners[ev] = fn; },
    remove() {},
  });
  const list = mkEl();
  const $ = () => list;
  const supabase = { from: () => { fromCalls++; return {
    select: () => ({ order: () => ({ limit: async () => ({ data: rows }) }) }),
    delete: () => ({ eq: () => ({ select: async () => ({ data: [{ id: "d1" }] }) }) }),
  }; } };
  const factory = new Function("$", "document", "supabase", "showToast",
    "confirm", "loadIntelStats", "setTimeout",
    helpers + "\n" + s + "\nreturn loadDocuments;");
  const loadDocuments = factory($, { createElement: mkEl }, supabase,
    (m, k) => toasts.push([m, k]), () => { confirmCalls++; return true; },
    () => {}, () => 0);
  await loadDocuments();
  return { cards: list.children, toasts,
    fromCalls: () => fromCalls, confirmCalls: () => confirmCalls };
}

const valid = { id: "d1", name: "notes <AI>.pdf", file_type: "application/pdf",
  size_bytes: 2048, chunk_count: 7,
  created_at: new Date(Date.now() - 2 * 3600e3).toISOString() };

const v = await run([valid]);
t("valid row renders exact card", () => {
  assert.equal(v.cards.length, 1);
  assert.equal(v.cards[0].innerHTML,
    '<div class="intel-card-doc">' +
    '<div class="doc-type-icon doc-type-pdf">PDF</div>' +
    '<div class="intel-card-doc-info">' +
    '<div class="intel-card-title" style="margin-bottom:.15rem">notes &lt;AI&gt;.pdf</div>' +
    '<div class="intel-card-meta">2.0 KB · 7 chunks · 2h ago</div>' +
    '</div></div>');
  assert.equal(v.cards[0].children[0].children[0].textContent, "Remove");
});

const m = await run([null,
  { id: 42, name: 42, file_type: 42, size_bytes: -5,
    chunk_count: "<b>999</b>", created_at: "not-a-date" },
  "junk", valid]);
await (async () => { const name = "malformed rows render honestly in place, sibling intact, no throw/markup";
  assert.equal(m.cards.length, 4, "every row kept in place");
  for (const card of m.cards.slice(0, 3)) {
    assert.ok(card.innerHTML.includes("(document name unavailable)"), "name disclosed");
    assert.ok(card.innerHTML.includes("doc-type-txt\">TXT<"), "generic icon");
    assert.ok(card.innerHTML.includes("date unavailable"), "date disclosed");
    assert.ok(!card.innerHTML.includes("chunks"), "no fake chunks");
    assert.ok(!card.innerHTML.includes(" B ·"), "no fake size");
  }
  const all = m.cards.map((c) => c.innerHTML).join("");
  assert.ok(!all.includes("<b>999</b>"), "chunk markup not rendered");
  assert.ok(!all.includes("NaN"), "no fabricated age/size");
  assert.equal(m.cards[3].innerHTML, v.cards[0].innerHTML, "valid sibling identical");
  // Remove on a malformed (id-less) card refuses honestly, no query.
  const before = m.fromCalls();
  await m.cards[0].children[0].children[0].listeners.click();
  assert.equal(m.fromCalls(), before, "no delete query for malformed id");
  assert.equal(m.confirmCalls(), 0, "no confirm for malformed id");
  assert.match(m.toasts.at(-1)[0], /Remove unavailable/);
  n++; console.log(`ok ${n} - ${name}`);
})();

console.log(`chat-document-row-shape-honesty: ${n}/${n} PASS`);
