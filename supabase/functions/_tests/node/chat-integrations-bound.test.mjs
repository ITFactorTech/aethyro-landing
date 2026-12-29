// Chat integrations bound (2026-12-29): only github/notion rows, limit 2;
// integrations/memory/document read errors logged, never silent-empty.
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/chat-integrations-bound.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const src = readFileSync(new URL("supabase/functions/chat/index.ts", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("integrations query filtered to used providers and bounded", () => {
  assert.match(src, /\.in\("provider", \["github", "notion"\]\)\.limit\(2\)/);
  assert.doesNotMatch(src, /from\("user_integrations"\)\.select\("provider, metadata"\)\.eq\("user_id", user\.id\),/);
});
t("integrations error logged before degrading to no tools", () => {
  assert.match(src, /if \(integrationsRes\.error\)\s*\n\s*console\.error\("chat: integrations lookup failed/);
});
t("memory/document RPC errors logged, not silent-empty", () => {
  assert.match(src, /const \{ data: memHits, error: memErr \}/);
  assert.match(src, /if \(memErr\) console\.error\("chat: memory retrieval failed"/);
  assert.match(src, /const \{ data: docHits, error: docErr \}/);
  assert.match(src, /if \(docErr\) console\.error\("chat: document retrieval failed"/);
});
console.log(`PASS ${n}/${n}`);
