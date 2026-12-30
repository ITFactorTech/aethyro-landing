// Own-routines truncation honesty (2026-12-30 q30): the chat panel
// fetched .limit(20) and rendered the newest routines as the whole
// list, a null/non-array payload rendered as confirmed-empty, and a
// thrown query could leave the panel on Loading. Fetch a sentinel
// row, disclose truncation only when it exists, and treat thrown or
// malformed loads as couldn't-load without clearing chain choices.
// Run: node supabase/functions/_tests/node/own-routines-truncation-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const html = readFileSync(new URL("app/chat.html", root), "utf8");
const start = html.indexOf("async function loadRoutines()");
assert.ok(start >= 0, "loadRoutines present");
const end = html.indexOf("async function loadCommunityRoutines()", start);
assert.ok(end > start, "loadRoutines bounded");
const src = html.slice(start, end);
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("sentinel row fetched, displayed set capped at 20 everywhere", () => {
  assert.match(src, /var OWN_ROUTINE_LIMIT=20;/);
  assert.match(src, /\.limit\(OWN_ROUTINE_LIMIT \+ 1\);/);
  assert.doesNotMatch(src, /\.limit\(20\);/);
  assert.match(src, /var routines=r\.data\.slice\(0,OWN_ROUTINE_LIMIT\);/);
  assert.match(src, /populateChainSelect\(routines\);/);
  assert.match(src, /var routineIds=routines\.map/);
  assert.match(src, /routines\.forEach\(function\(rt\)\{/);
  assert.match(src, /routines\.forEach\(function\(other\)\{/);
});
t("truncation disclosed only when sentinel present, no total claimed", () => {
  assert.match(src, /var hasMoreRoutines=r\.data\.length>OWN_ROUTINE_LIMIT;/);
  assert.match(src, /if\(hasMoreRoutines\)\{/);
  assert.match(src, /Showing your '\+OWN_ROUTINE_LIMIT\+' most recent routines — older routines exist but aren\\'t shown here\./);
});
t("thrown or malformed load is couldn't-load, never false-empty", () => {
  assert.match(src, /catch\(e\)\{ r=\{data:null,error:e\}; \}/);
  assert.match(src, /if\(r\.error\|\|!Array\.isArray\(r\.data\)\)\{ loadCommunityRoutines\(\); list\.innerHTML='[^']*Couldn\\'t load your routines/);
  assert.doesNotMatch(src, /if\(!r\.data\|\|!r\.data\.length\)/);
  assert.ok(src.indexOf("catch(e)") < src.indexOf("if(seq!==routinesLoadSeq) return;"));
});
t("failed load does not clear chain choices; valid empty still does", () => {
  assert.ok(src.indexOf("if(r.error||!Array.isArray(r.data))") < src.indexOf("populateChainSelect(routines);"));
  assert.match(src, /if\(!routines\.length\)\{ loadCommunityRoutines\(\);/);
  assert.match(src, /No routines yet/);
});
console.log(`${n}/${n} PASS`);
