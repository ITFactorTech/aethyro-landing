// Embed-content bound (2026-12-28): caps before Voyage spend/DB write.
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/embed-limit.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };
const { validateEmbedBody, embedBatches, clampSearchLimit, EMBED_CAPS } =
  await import(new URL("supabase/functions/_shared/embed-limit.ts", root).href);

await t("in-cap traffic unchanged (chat memory 2000, search, doc)", () => {
  assert.equal(validateEmbedBody({ type: "memory", role: "user", content: "x".repeat(2000) }).ok, true);
  assert.equal(validateEmbedBody({ type: "memory", role: "assistant", content: "hi" }).ok, true);
  assert.equal(validateEmbedBody({ type: "search", query: "what did I say", limit: 8 }).ok, true);
  assert.equal(validateEmbedBody({ type: "document", name: "a.pdf", file_type: "application/pdf", content: "x".repeat(100_000) }).ok, true);
});
await t("over-cap -> 413, boundary exact passes", () => {
  for (const [body] of [
    [{ type: "memory", role: "user", content: "x".repeat(EMBED_CAPS.memoryContent + 1) }],
    [{ type: "search", query: "x".repeat(EMBED_CAPS.searchQuery + 1) }],
    [{ type: "document", name: "a", content: "x".repeat(EMBED_CAPS.documentContent + 1) }],
    [{ type: "document", name: "x".repeat(256), content: "hello world hello world" }],
  ]) { const v = validateEmbedBody(body); assert.equal(v.ok, false); assert.equal(v.status, 413); }
  assert.equal(validateEmbedBody({ type: "document", name: "a", content: "x".repeat(EMBED_CAPS.documentContent) }).ok, true);
});
await t("malformed -> 400 (no crash on non-string)", () => {
  for (const body of [null, "x", {}, { type: "nope" },
    { type: "memory", role: "system", content: "hi" },
    { type: "memory", role: "user", content: 42 },
    { type: "document", name: "a", content: ["x"] },
    { type: "search", query: "   " }]) {
    const v = validateEmbedBody(body); assert.equal(v.ok, false, JSON.stringify(body)); assert.equal(v.status, 400);
  }
});
await t("batches: order preserved, <=128, empty -> []", () => {
  const items = Array.from({ length: 300 }, (_, i) => i);
  const b = embedBatches(items);
  assert.deepEqual(b.map((x) => x.length), [128, 128, 44]);
  assert.deepEqual(b.flat(), items);
  assert.deepEqual(embedBatches([]), []);
});
await t("wiring: validator before embed/DB, empty-doc + orphan guards", () => {
  const src = read("supabase/functions/embed-content/index.ts");
  assert.ok(src.indexOf("validateEmbedBody(body)") < src.indexOf("await embed("));
  assert.ok(src.indexOf("no embeddable content") < src.indexOf('from("user_documents")\n      .insert'));
  assert.match(src, /from\("user_documents"\)\.delete\(\)\.eq\("id", doc\.id\)/);
  assert.match(src, /embedBatches\(texts\)/);
});
await t("search limit clamp: NaN/string/null cannot reach LIMIT NULL", () => {
  // The bypass: Math.min("abc", 10) is NaN -> JSON null -> LIMIT NULL
  // (unbounded). Every junk shape must land on the default instead.
  for (const k of ["abc", "8", NaN, Infinity, -Infinity, null, undefined,
                   true, {}, [], [8]])
    assert.equal(clampSearchLimit(k), 5, JSON.stringify(k));
  assert.equal(clampSearchLimit(8), 8);        // frontend caller unchanged
  assert.equal(clampSearchLimit(10), 10);
  assert.equal(clampSearchLimit(11), 10);
  assert.equal(clampSearchLimit(1e9), 10);
  assert.equal(clampSearchLimit(1), 1);
  assert.equal(clampSearchLimit(0), 1);
  assert.equal(clampSearchLimit(-5), 1);       // was a swallowed RPC error
  assert.equal(clampSearchLimit(3.7), 3);      // was an int-param error
  assert.equal(clampSearchLimit(0.5), 1);
});
await t("search source gate: junk source 400s, real shapes pass", () => {
  for (const source of ["document", "MEMORY", 42, null, {}]) {
    const v = validateEmbedBody({ type: "search", query: "q", source });
    assert.equal(v.ok, false, JSON.stringify(source)); assert.equal(v.status, 400);
  }
  for (const source of [undefined, "memory", "documents"])
    assert.equal(validateEmbedBody({ type: "search", query: "q", source }).ok, true);
});
await t("wiring: clamp both RPCs, null-vec guard, RPC error logged", () => {
  const src = read("supabase/functions/embed-content/index.ts");
  assert.ok(!src.includes("Math.min(k"), "raw Math.min(k bound is gone");
  assert.match(src, /p_limit: clampSearchLimit\(k\)/);
  assert.match(src, /if \(!vecs\?\.\[0\]\) return ok\(\{ results: \[\], degraded: true \}\)/);
  assert.match(src, /console\.error\(`embed-content search/);
});
console.log(`embed-limit ${n}/${n} PASS`);
