// Chat receipt-verify honesty (2027-01-01 q30 1436):
// receiptVerifyOutcome returned raw vr.error.message and the renderer
// showed it verbatim. An RPC/library error message is not a confirmed
// user-safe reason; verbatim display can leak internals and misstate
// cause. The error branch must show fixed generic copy only, while
// valid/mismatch/unconfirmed verdicts stay exactly as they were.
// Run: node supabase/functions/_tests/node/chat-receipt-verify-shape-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const chat = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

const start = chat.indexOf("function receiptVerifyOutcome(vr, receipt){");
assert.ok(start > 0);
const block = chat.slice(start, chat.indexOf("var _lastReceipt", start));

t("error branch returns kind only, no message payload", () => {
  assert.match(block, /return \{kind:'error'\};/);
  assert.ok(!block.includes("kind:'error',message"));
});
t("verify pair never reads .message", () => {
  assert.ok(!block.includes(".message"));
  assert.ok(!chat.includes("vr.error.message"));
});
t("renderer shows fixed generic copy on error", () => {
  assert.ok(block.includes("out.textContent='Could not verify — please try again.';"));
  assert.ok(!block.includes("'Could not verify: '"));
});
t("valid verdict retained verbatim", () => {
  assert.ok(block.includes("✓ Signature valid — recomputed server-side from the stored payload and matched exactly."));
});
t("mismatch verdict retained verbatim", () => {
  assert.ok(block.includes("✗ Signature mismatch — this receipt may have been altered."));
});
t("unconfirmed verdict retained verbatim", () => {
  assert.ok(block.includes("Could not confirm the signature — please try again."));
});
console.log(`chat-receipt-verify-shape-honesty: ${n}/${n} PASS`);
