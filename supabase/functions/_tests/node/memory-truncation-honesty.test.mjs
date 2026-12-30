// Memory truncation honesty (2026-12-30 q30): the recent-memory list
// fetched .limit(20) and rendered the newest memories as the whole
// list (search only filters shown entries), a null/non-array payload
// rendered as confirmed-empty, a thrown query could leave Loading,
// and the role-count header targeted list.previousElementSibling —
// the search input — so it never rendered. Fetch a sentinel row,
// disclose truncation only when it exists, treat thrown/malformed
// loads as couldn't-load, and update the header by id with the
// actual shown count.
// Run: node supabase/functions/_tests/node/memory-truncation-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const html = readFileSync(new URL("app/chat.html", root), "utf8");
const start = html.indexOf("async function loadMemories()");
assert.ok(start >= 0, "loadMemories present");
const end = html.indexOf("$('memorySearch')", start);
assert.ok(end > start, "loadMemories bounded");
const src = html.slice(start, end);
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("sentinel row fetched, displayed set capped at 20", () => {
  assert.match(src, /var MEM_LIMIT=20;/);
  assert.match(src, /\.limit\(MEM_LIMIT \+ 1\);/);
  assert.doesNotMatch(src, /\.limit\(20\);/);
  assert.match(src, /var mems=mr\.data\.slice\(0,MEM_LIMIT\);/);
  assert.match(src, /mems\.forEach\(function\(mem\)\{/);
  assert.doesNotMatch(src, /mr\.data\.forEach/);
});
t("truncation disclosed only when sentinel present, no total claimed", () => {
  assert.match(src, /var hasMoreMems=mr\.data\.length>MEM_LIMIT;/);
  assert.match(src, /if\(hasMoreMems\)\{/);
  assert.match(src, /Showing your '\+MEM_LIMIT\+' most recent memories — older memories exist but aren\\'t shown or searchable here\./);
});
t("thrown or malformed load is couldn't-load, never false-empty", () => {
  assert.match(src, /catch\(e\)\{ mr=\{data:null,error:e\}; \}/);
  assert.match(src, /if\(mr\.error\|\|!Array\.isArray\(mr\.data\)\)\{/);
  assert.match(src, /Couldn\\'t load your memory/);
  assert.doesNotMatch(src, /if\(!mr\.data\|\|!mr\.data\.length\)/);
});
t("valid empty still shows the empty state, after the error gate", () => {
  assert.match(src, /if\(!mems\.length\)\{/);
  assert.match(src, /No memory yet/);
  assert.ok(src.indexOf("if(mr.error||!Array.isArray(mr.data))") < src.indexOf("if(!mems.length)"));
});
t("header updated by id with actual shown count, not dead sibling", () => {
  assert.match(html, /id="memoryListHeader">Recent Conversation Memory<\/p>/);
  assert.match(src, /var memHeader=\$\('memoryListHeader'\);/);
  assert.doesNotMatch(src, /previousElementSibling/);
  assert.match(src, /\(showing '\+mems\.length\+'\)/);
  assert.doesNotMatch(src, /\(last 20\)/);
  assert.match(src, /var userCount=mems\.filter/);
  assert.match(src, /var asstCount=mems\.filter/);
});
console.log(`${n}/${n} PASS`);
