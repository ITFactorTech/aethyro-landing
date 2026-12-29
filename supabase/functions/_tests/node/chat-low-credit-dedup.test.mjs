// chat low-credit dedup (2026-12-29): chat uses shared trigger.
// Run: node supabase/functions/_tests/node/chat-low-credit-dedup.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };
const chat = read("supabase/functions/chat/index.ts");
const shared = read("supabase/functions/_shared/low-credit-trigger.ts");

await t("chat imports and awaits shared trigger exactly once", () => {
  assert.match(chat, /import \{ maybeTriggerLowCredit \} from "\.\.\/_shared\/low-credit-trigger\.ts";/);
  assert.equal(chat.split("maybeTriggerLowCredit(supaAdmin").length - 1, 1);
  assert.match(chat, /await maybeTriggerLowCredit\(supaAdmin, SERVICE_ROLE_KEY, user\.id, newBal\);/);
});
await t("no local threshold or inline low-credit invokes left in chat", () => {
  assert.doesNotMatch(chat, /const LOW_CREDIT_THRESHOLD/);
  assert.doesNotMatch(chat, /functions\.invoke\("send-low-credit-email"/);
  assert.doesNotMatch(chat, /functions\.invoke\("auto-topup-charge"/);
  assert.doesNotMatch(chat, /\.select\("[^"]*warned_at/); // historical header comments may name columns
});
await t("trigger call precedes testimonial block in finalize", () => {
  assert.ok(chat.indexOf("await maybeTriggerLowCredit") <
            chat.indexOf("rpc(\"request_testimonial_if_eligible\""));
});
await t("shared trigger keeps parity semantics chat relied on", () => {
  assert.match(shared, /LOW_CREDIT_THRESHOLD = 30/);
  assert.match(shared, /balance <= 0.*depleted: true/s);
  assert.match(shared, /auto_topup_enabled/);
  assert.match(shared, /functions\.invoke\("auto-topup-charge"/);
});
console.log(`PASS ${n}/${n}`);
