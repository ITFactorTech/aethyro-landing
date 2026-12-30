// Routines gallery truncation honesty (2026-12-30 q30): the public
// gallery fetched .limit(30) and rendered it as the whole gallery,
// and a null/non-array payload rendered as confirmed-empty. Fetch a
// sentinel row, disclose truncation only when it exists, and treat
// malformed payloads as couldn't-load.
// Run: node supabase/functions/_tests/node/routines-gallery-truncation-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const src = readFileSync(new URL("routines.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("sentinel row fetched, at most 30 rendered", () => {
  assert.match(src, /var GALLERY_LIMIT = 30;/);
  assert.match(src, /\.limit\(GALLERY_LIMIT \+ 1\);/);
  assert.doesNotMatch(src, /\.limit\(30\);/);
  assert.match(src, /r\.data\.slice\(0, GALLERY_LIMIT\)/);
});
t("truncation disclosed only when sentinel present, no total claimed", () => {
  assert.match(src, /r\.data\.length > GALLERY_LIMIT/);
  assert.match(src, /if\(hasMore\)\{/);
  assert.match(src, /Showing the '\+GALLERY_LIMIT\+' most-forked public routines — more are in the gallery than fit on this page\./);
});
t("malformed payload is couldn't-load, never false-empty", () => {
  assert.match(src, /if\(!Array\.isArray\(r\.data\)\) throw new Error\('Unexpected routines payload'\);/);
  assert.doesNotMatch(src, /renderRoutines\(r\.data \|\| \[\]\)/);
});
t("valid empty still renders the empty state", () => {
  assert.match(src, /if\(!rows\.length\)\{/);
  assert.match(src, /No public routines yet/);
});
console.log(`${n}/${n} PASS`);
