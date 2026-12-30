// Ledger truncation honesty (2026-12-30 q30): dashboard credit
// history fetched .limit(20) and rendered the newest rows as the
// whole history, with older transactions silently unreachable.
// Fetch a sentinel row, disclose truncation only when it exists,
// and keep counts/sums/auto-topup pack lookup on the displayed set.
// Run: node supabase/functions/_tests/node/ledger-truncation-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const html = readFileSync(new URL("app/dashboard.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("sentinel row fetched, displayed set capped at 20", () => {
  assert.match(html, /var LEDGER_LIMIT=20;/);
  assert.match(html, /from\('credit_ledger'\)\.select\('\*'\)\.order\('created_at',\{ascending:false\}\)\.limit\(LEDGER_LIMIT \+ 1\)/);
  assert.doesNotMatch(html, /select\('\*'\)[^\n]*\.limit\(20\)/);
  assert.match(html, /var ledger = ledgerKnown \? ledRes\.data\.slice\(0, LEDGER_LIMIT\) : \[\];/);
});
t("truncation disclosed only when sentinel present, no total claimed", () => {
  assert.match(html, /var hasMoreLedger = ledgerKnown && ledRes\.data\.length > LEDGER_LIMIT;/);
  assert.match(html, /hasMoreLedger\n\s*\? '<p class="muted"[^>]*>Showing your '\+LEDGER_LIMIT\+' most recent transactions — older transactions exist but aren\\'t shown here\.<\/p>'/);
});
t("counts and sums use displayed set, never sentinel", () => {
  assert.match(html, /var totalSpend = ledger\.filter\(function\(r\)\{ return r\.delta<0; \}\)/);
  assert.match(html, /' credits spent in last '\+ledger\.length\+' transactions'/);
  assert.doesNotMatch(html, /ledRes\.data\.length\+' transactions'/);
  assert.doesNotMatch(html, /ledRes\.data\.filter/);
});
t("error/malformed is couldn't-load; valid empty explicit after gate", () => {
  assert.match(html, /var ledgerKnown = !ledRes\.error && Array\.isArray\(ledRes\.data\);/);
  assert.match(html, /if\(!ledgerKnown\)\{\n\s*\$\('historyList'\)\.innerHTML = '<p class="muted">Could not load credit history/);
  const errAt = html.indexOf("Could not load credit history");
  const emptyAt = html.indexOf("No transactions yet — send your first message", errAt);
  assert.ok(emptyAt > errAt, "explicit empty branch after error gate");
  assert.match(html, /\} else \{\n\s*\$\('historyList'\)\.innerHTML = '<p class="muted">No transactions yet/);
});
t("auto-topup pack lookup scans displayed ledger only", () => {
  assert.match(html, /for\(var i=0;i<ledger\.length;i\+\+\)\{\n\s*if\(ledger\[i\]\.reason === 'purchase'/);
  assert.doesNotMatch(html, /var ledger = \(!ledRes\.error/);
});
console.log(`${n}/${n} PASS`);
