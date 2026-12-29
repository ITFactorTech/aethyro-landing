// embed-content silent errors (2026-12-29): Voyage failures logged,
// vectors placed by index + dimension-checked, has_embeddings honest,
// cleanup/chunk_count writes checked, raw DB messages not returned,
// search degradation flagged.
// Run: node supabase/functions/_tests/node/embed-silent.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const src = readFileSync(new URL("supabase/functions/embed-content/index.ts", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("Voyage !ok and network failure logged, not silent nulls", () => {
  assert.match(src, /console\.error\(`embed-content: Voyage embeddings HTTP \$\{resp\.status\}/);
  assert.match(src, /console\.error\("embed-content: Voyage embeddings request failed:"/);
  assert.doesNotMatch(src, /if \(!resp\.ok\) return texts\.map/);
});
t("vectors placed by index, wrong dimension dropped + logged", () => {
  assert.match(src, /Number\.isInteger\(d\?\.index\) \? d\.index : pos/);
  assert.match(src, /d\.embedding\.length === 1024/);
  assert.match(src, /bad dimension/);
});
t("has_embeddings counts landed vectors, not the container", () => {
  assert.match(src, /const embeddedChunks = embeddings\?\.filter\(Boolean\)\.length \?\? 0;/);
  assert.match(src, /has_embeddings: embeddedChunks > 0, embedded_chunks: embeddedChunks/);
  assert.doesNotMatch(src, /has_embeddings: !!embeddings/);
});
t("orphan delete + chunk_count update checked + logged", () => {
  assert.match(src, /const \{ error: delErr \} = await supaAdmin\.from\("user_documents"\)\.delete\(\)/);
  assert.match(src, /console\.error\("embed-content document: orphan cleanup delete failed", delErr\.message\);/);
  assert.match(src, /const \{ error: countErr \} = await supaAdmin/);
  assert.match(src, /console\.error\("embed-content document: chunk_count update failed", countErr\.message\);/);
});
t("no raw DB message returned; detail logged, generic 500", () => {
  assert.doesNotMatch(src, /err\(\w*[Ee]rr\.message/);
  assert.match(src, /console\.error\("embed-content memory: insert failed", error\.message\); return err\("internal error", 500\);/);
  assert.match(src, /console\.error\("embed-content document: chunk insert failed", chunkErr\.message\);/);
});
t("search degradation flagged, empty results not passed off as no-matches", () => {
  assert.equal((src.match(/\{ results: \[\], degraded: true \}/g) ?? []).length, 2);
});
console.log(`${n}/${n} PASS`);
