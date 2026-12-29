// Embed-content rate limits (2026-12-29): memory 240/hr, search
// 120/hr, document 20/hr per user, separate budgets, counted after
// validation and before any Voyage call or DB write; RPC error
// fails CLOSED (503), over cap 429.
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/embed-rate-limit.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  EMBED_RATE_LIMITS,
  embedOverLimit,
  embedWindowStart,
} from "../../_shared/embed-limit.ts";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };

await t("caps are 240 memory / 120 search / 20 document, distinct keys", () => {
  assert.equal(EMBED_RATE_LIMITS.memory.maxPerHour, 240);
  assert.equal(EMBED_RATE_LIMITS.search.maxPerHour, 120);
  assert.equal(EMBED_RATE_LIMITS.document.maxPerHour, 20);
  const keys = Object.values(EMBED_RATE_LIMITS).map((b) => b.keyType);
  assert.deepEqual(keys.sort(), ["embed_document", "embed_memory", "embed_search"]);
});
await t("over only above the given cap; junk counts not over", () => {
  for (const [max, over] of [[240, 241], [120, 121], [20, 21]]) {
    assert.equal(embedOverLimit(max, max), false);
    assert.equal(embedOverLimit(over, max), true);
  }
  // Junk counts are not "over" (caller fails closed on RPC error).
  for (const c of [null, undefined, NaN, Infinity, "21", {}, []])
    assert.equal(embedOverLimit(c, 20), false, JSON.stringify(c));
});
await t("window is the fixed UTC hour containing now", () => {
  assert.equal(embedWindowStart(Date.parse("2026-12-29T03:06:48.123Z")),
    "2026-12-29T03:00:00.000Z");
  assert.equal(embedWindowStart(Date.parse("2026-12-29T03:59:59.999Z")),
    "2026-12-29T03:00:00.000Z");
  assert.equal(embedWindowStart(Date.parse("2026-12-29T04:00:00.000Z")),
    "2026-12-29T04:00:00.000Z");
  assert.equal(embedWindowStart(0), "1970-01-01T00:00:00.000Z");
});
await t("embed-content: validation < limit < Voyage/DB; fail-closed 429", () => {
  const src = read("supabase/functions/embed-content/index.ts");
  // One shared gate for all three types / both auth paths.
  assert.equal(src.split('supaAdmin.rpc("increment_rate_limit"').length - 1, 1);
  assert.match(src, /p_key_type: budget\.keyType/);
  assert.match(src, /p_key_value: userId/);
  assert.match(src, /p_window_start: embedWindowStart\(Date\.now\(\)\)/);
  assert.match(src, /if \(rlErr\) \{\s*console\.error\(`embed-content: \$\{type\} rate limit check failed`/s);
  assert.match(src, /return err\("Temporarily unavailable", 503\);/);
  assert.match(src, /if \(embedOverLimit\(rlCount, budget\.maxPerHour\)\) \{/);
  assert.match(src, /status: 429, headers: \{ \.\.\.CORS, "Content-Type": "application\/json", "Retry-After": "3600" \}/);
  // Order inside handleRequest: validation, then limit, then the
  // first branch's Voyage embed and DB insert.
  const validate = src.indexOf("const verdict = validateEmbedBody(body);");
  const limit = src.indexOf('supaAdmin.rpc("increment_rate_limit"');
  const firstEmbed = src.indexOf("const vecs = await embed([content]);");
  const firstInsert = src.indexOf('.from("memory_embeddings").insert(');
  assert.ok(validate > -1 && limit > validate, "limit after validation");
  assert.ok(firstEmbed > limit, "limit counted before Voyage embed");
  assert.ok(firstInsert > limit, "limit counted before DB write");
  // Budget lookup is by validated type only.
  assert.match(src, /EMBED_RATE_LIMITS\[type as keyof typeof EMBED_RATE_LIMITS\]/);
});
console.log(`PASS ${n}/${n}`);
