// Chat input bound (2026-12-28): caps before credit/Voyage/provider spend.
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/chat-limit.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };
const { validateChatBody, CHAT_CAPS } =
  await import(new URL("supabase/functions/_shared/chat-limit.ts", root).href);

await t("in-cap frontend traffic unchanged", () => {
  assert.equal(validateChatBody({ message: "hi" }).ok, true);
  assert.equal(validateChatBody({ message: "", attachments: [{ type: "text", filename: "a.txt", content: "x".repeat(100_000) }] }).ok, true);
  assert.equal(validateChatBody({ attachments: [{ type: "image", filename: "a.png", mediaType: "image/png", data: "A".repeat(1_000_000) }] }).ok, true);
  // long assistant reply in history (~8192 tokens) + dropped system entries
  const history = [{ role: "system", content: 42 },
    ...Array.from({ length: 30 }, () => ({ role: "assistant", content: "x".repeat(32_000) }))];
  assert.equal(validateChatBody({ message: "next", history }).ok, true);
  // attachments beyond first 3 are sliced away by handler, not validated
  const atts = Array.from({ length: 3 }, () => ({ type: "text", content: "ok" }));
  atts.push({ type: "bogus" });
  assert.equal(validateChatBody({ message: "hi", attachments: atts }).ok, true);
});
await t("over-cap -> 413, boundary exact passes", () => {
  for (const body of [
    { message: "x".repeat(CHAT_CAPS.message + 1) },
    { message: "hi", history: [{ role: "user", content: "x".repeat(CHAT_CAPS.historyContent + 1) }] },
    { message: "hi", history: Array.from({ length: CHAT_CAPS.historyEntries + 1 }, () => ({ role: "user", content: "x" })) },
    { attachments: [{ type: "image", mediaType: "image/png", data: "A".repeat(CHAT_CAPS.imageData + 1) }] },
    { attachments: [{ type: "text", content: "x".repeat(CHAT_CAPS.textContent + 1) }] },
    { attachments: [{ type: "text", filename: "x".repeat(256), content: "ok" }] },
  ]) { const v = validateChatBody(body); assert.equal(v.ok, false); assert.equal(v.status, 413, v.error); }
  assert.equal(validateChatBody({ message: "x".repeat(CHAT_CAPS.message) }).ok, true);
});
await t("malformed -> 400 (no crash on non-string message/history)", () => {
  for (const body of [null, "x", { message: 42 }, { message: ["hi"] },
    { message: "hi", history: "nope" },
    { message: "hi", history: [{ role: "user", content: { evil: 1 } }] },
    { message: "hi", attachments: "nope" },
    { attachments: [{ type: "image", mediaType: "image/svg+xml", data: "AA" }] },
    { attachments: [{ type: "image", mediaType: "image/png" }] },
    { attachments: [{ type: "text", content: 42 }] },
    { attachments: [{ type: "video", data: "AA" }] }]) {
    const v = validateChatBody(body); assert.equal(v.ok, false, JSON.stringify(body)?.slice(0, 80)); assert.equal(v.status, 400);
  }
});
await t("wiring: validator before credit check and embedText spend", () => {
  const src = read("supabase/functions/chat/index.ts");
  assert.ok(src.indexOf("validateChatBody(body)") > -1);
  assert.ok(src.indexOf("validateChatBody(body)") < src.indexOf('rpc("get_credit_balance"'));
  assert.ok(src.indexOf("validateChatBody(body)") < src.indexOf("embedText(message)"));
});
console.log(`chat-limit ${n}/${n} PASS`);
