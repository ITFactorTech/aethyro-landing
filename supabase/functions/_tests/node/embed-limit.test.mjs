// Embed-content bound (2026-12-28): caps before Voyage spend/DB write.
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/embed-limit.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };
const { validateEmbedBody, embedBatches, EMBED_CAPS } =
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
console.log(`embed-limit ${n}/${n} PASS`);
