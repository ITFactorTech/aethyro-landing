// api-chat strict validation (2026-12-29): unknown model must 400,
// never silently bill sonnet; exact key shape before DB lookup.
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/api-chat-validation.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };
const src = read("supabase/functions/api-chat/index.ts");

await t("key shape is exact ak_live_ + 48 hex, checked before DB lookup", () => {
  assert.match(src, /\/\^ak_live_\[0-9a-f\]\{48\}\$\/\.test\(apiKey\)/);
  assert.ok(src.indexOf("ak_live_[0-9a-f]{48}") < src.indexOf('.from("api_keys")'));
  assert.doesNotMatch(src, /startsWith\("ak_live_"\)/);
});
await t("message+messages both present is 400", () => {
  assert.match(src, /"message" in body && "messages" in body/);
  assert.match(src, /not both" \}, 400\)/);
});
await t("non-boolean stream is 400, streamRequested defined once", () => {
  assert.match(src, /"stream" in body && typeof body\.stream !== "boolean"/);
  assert.equal([...src.matchAll(/const streamRequested/g)].length, 1);
});
await t("unknown/non-string model is 400 listing valid values", () => {
  assert.match(src, /"model" in body &&\s+body\.model !== "haiku" && body\.model !== "sonnet" &&\s+body\.model !== "opus" && body\.model !== "auto"/s);
  assert.match(src, /must be one of: haiku, sonnet, opus, auto" \}, 400\)/);
});
await t("no silent sonnet fallback branch remains; absent still defaults", () => {
  assert.doesNotMatch(src, /\} else \{\s+modelKey = "sonnet";/);
  assert.match(src, /typeof body\?\.model === "string" \? body\.model : "sonnet"/);
});
await t("validation precedes embedding and reserve spend", () => {
  const v = src.indexOf('must be one of: haiku');
  assert.ok(v > 0 && v < src.indexOf("embedText(lastUserMessage)"));
  assert.ok(v < src.indexOf("await reserveCreditsWith"));
  assert.ok(src.indexOf("not both") < src.indexOf("await reserveCreditsWith"));
});
console.log(`PASS ${n}/${n}`);
