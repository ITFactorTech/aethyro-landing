// Conversation-list truncation honesty (2026-12-30 q30): chat sidebar
// fetched .limit(100) and rendered the newest rows as the whole
// account, older conversations silently unreachable and search
// silently scoped to the loaded 100. Malformed data (r.data||[])
// read as a valid empty account, and a thrown await was uncaught.
// Fetch a sentinel row, disclose truncation/search scope only when
// it exists, and route error/non-array/thrown to couldn't-load.
// Run: node supabase/functions/_tests/node/conversation-list-truncation-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const html = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("sentinel row fetched, displayed set capped at 100", () => {
  assert.match(html, /var CONV_LIST_LIMIT=100;/);
  assert.match(html, /from\('conversations'\)\n\s*\.select\('id,title,updated_at'\)\n\s*\.order\('updated_at',\{ascending:false\}\)\n\s*\.limit\(CONV_LIST_LIMIT \+ 1\);/);
  assert.doesNotMatch(html, /\.limit\(100\)/);
  assert.match(html, /_allConvs=r\.data\.slice\(0,CONV_LIST_LIMIT\);/);
});
t("truncation disclosed only when sentinel present, no total claimed", () => {
  assert.match(html, /_convListTruncated=r\.data\.length>CONV_LIST_LIMIT;/);
  assert.match(html, /if\(_convListTruncated\)\{/);
  assert.match(html, /'Showing your '\+CONV_LIST_LIMIT\+' most recent conversations — older ones exist but aren\\'t shown here, and search only covers these '\+CONV_LIST_LIMIT\+'\.'/);
});
t("search scope disclosed when truncated; filtered render flagged", () => {
  assert.match(html, /'Search only covers your '\+CONV_LIST_LIMIT\+' most recent conversations — older ones exist but aren\\'t searched here\.'/);
  assert.match(html, /\}\),true\);/);
  assert.match(html, /function renderConvList\(convs,filtered\)\{/);
});
t("error/non-array/thrown is couldn't-load, never false-empty", () => {
  assert.match(html, /catch\(e\)\{ r=\{error:e\}; \}/);
  assert.match(html, /if\(r\.error\|\|!Array\.isArray\(r\.data\)\)\{/);
  assert.doesNotMatch(html, /_allConvs=r\.data\|\|\[\];/);
  const gateAt = html.indexOf("if(r.error||!Array.isArray(r.data)){");
  const emptyAt = html.indexOf("'No conversations yet.'", gateAt);
  assert.ok(emptyAt > gateAt, "explicit empty branch after error gate");
});
t("filtered empty wording never claims a cap that may not exist", () => {
  assert.match(html, /_convListTruncated \? 'No matches in your '\+CONV_LIST_LIMIT\+' most recent conversations\.' : 'No matches\.'/);
});
console.log(`${n}/${n} PASS`);
