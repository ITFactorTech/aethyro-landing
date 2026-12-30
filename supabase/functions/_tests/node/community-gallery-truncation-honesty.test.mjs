// Community gallery truncation honesty (2026-12-30 q30): the chat
// panel's community gallery fetched .limit(20) and rendered it as
// the whole gallery, and a null/non-array payload rendered as
// confirmed-empty. Fetch a sentinel row, disclose truncation only
// when it exists, and treat malformed payloads as couldn't-load.
// Run: node supabase/functions/_tests/node/community-gallery-truncation-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const html = readFileSync(new URL("app/chat.html", root), "utf8");
const start = html.indexOf("async function loadCommunityRoutines()");
assert.ok(start >= 0, "loadCommunityRoutines present");
const end = html.indexOf("async function loadIntegrations()", start);
assert.ok(end > start, "loadCommunityRoutines bounded");
const src = html.slice(start, end);
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("sentinel row fetched, at most 20 rendered", () => {
  assert.match(src, /var COMMUNITY_LIMIT = 20;/);
  assert.match(src, /\.limit\(COMMUNITY_LIMIT \+ 1\);/);
  assert.doesNotMatch(src, /\.limit\(20\);/);
  assert.match(src, /r\.data\.slice\(0, COMMUNITY_LIMIT\)\.forEach/);
});
t("truncation disclosed only when sentinel present, no total claimed", () => {
  assert.match(src, /var hasMore = r\.data\.length > COMMUNITY_LIMIT;/);
  assert.match(src, /if\(hasMore\)\{/);
  assert.match(src, /Showing the '\+COMMUNITY_LIMIT\+' most-forked public routines — more are in the gallery than fit here\./);
});
t("malformed payload is couldn't-load, never false-empty", () => {
  assert.match(src, /if\(r\.error\|\|!Array\.isArray\(r\.data\)\)\{/);
  assert.doesNotMatch(src, /if\(!r\.data\|\|!r\.data\.length\)/);
});
t("valid empty still renders the empty state", () => {
  assert.match(src, /if\(!r\.data\.length\)\{/);
  assert.match(src, /No public routines yet/);
});
console.log(`${n}/${n} PASS`);
