// List load-error honesty (2026-12-29): a failed query must not render
// the "No X yet" empty state in tasks / own routines / community
// gallery / memory lists, nor an ok "No steps" toast for task steps.
// Run: node supabase/functions/_tests/node/list-error-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const src = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };
const slice = (a, b) => src.slice(src.indexOf(a), src.indexOf(b, src.indexOf(a)));

t("no conflated error-or-empty condition remains in any list loader", () => {
  // Scoped to loader slices: write-confirmation arms (rename etc.)
  // legitimately reuse this guard shape outside list loaders.
  const loaders = [
    slice("async function loadTasks", "async function loadDocuments"),
    slice("async function loadRoutines", "async function loadCommunityRoutines"),
    slice("async function loadCommunityRoutines", "async function loadIntegrations"),
    src.slice(src.indexOf("memory_embeddings")),
  ];
  for (const s of loaders)
    assert.doesNotMatch(s, /if\((?:r|mr)\.error\|\|!(?:r|mr)\.data\|\|!(?:r|mr)\.data\.length\)/);
});
t("tasks: error branch precedes empty state", () => {
  const s = slice("async function loadTasks", "async function loadDocuments");
  assert.match(s, /if\(r\.error\|\|!Array\.isArray\(r\.data\)\)\{ list\.innerHTML='[^']*Couldn\\'t load your tasks/);
  assert.ok(s.indexOf("Couldn't load your tasks") < s.indexOf("No tasks yet"));
  assert.match(s, /if\(!r\.data\.length\)\{/);
});
t("task steps: query error is an err toast, not 'No steps recorded yet'", () => {
  assert.match(src, /if\(sr\.error\|\|!Array\.isArray\(sr\.data\)\)\{ stepsBtn\.textContent='Steps'; showToast\('Couldn\\'t load steps — try again','err'\); return; \}/);
  assert.ok(src.indexOf("Couldn't load steps") < src.indexOf("No steps recorded yet"));
});
t("own routines: error distinct, gallery still loads on both branches", () => {
  const s = slice("async function loadRoutines", "async function loadCommunityRoutines");
  assert.match(s, /if\(r\.error\|\|!Array\.isArray\(r\.data\)\)\{ loadCommunityRoutines\(\); list\.innerHTML='[^']*Couldn\\'t load your routines/);
  assert.match(s, /if\(!routines\.length\)\{ loadCommunityRoutines\(\);/);
  assert.ok(s.indexOf("Couldn't load your routines") < s.indexOf("No routines yet"));
});
t("community gallery: error branch precedes empty state", () => {
  const s = slice("async function loadCommunityRoutines", "async function loadIntegrations");
  assert.match(s, /if\(r\.error\|\|!Array\.isArray\(r\.data\)\)\{\s+list\.innerHTML='[^']*Couldn\\'t load the community gallery/);
  assert.ok(s.indexOf("Couldn't load the community gallery") < s.indexOf("No public routines yet"));
});
t("memory: error branch precedes empty state", () => {
  const s = src.slice(src.indexOf("memory_embeddings"));
  assert.match(s, /if\(mr\.error\|\|!Array\.isArray\(mr\.data\)\)\{\s+list\.innerHTML='[^']*Couldn\\'t load your memory/);
  assert.ok(s.indexOf("Couldn't load your memory") < s.indexOf("No memory yet"));
  assert.match(s, /if\(!mems\.length\)\{/);
});
console.log(`list-error-honesty: ${n}/${n} PASS`);
