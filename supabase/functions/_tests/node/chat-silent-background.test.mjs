// Chat silent background errors (2026-12-29): monthly-spend RPC,
// auto-title, testimonial eligibility/invoke, memory update/extraction,
// embed-content invokes logged; billed reply never failed by them.
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/chat-silent-background.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const chat = readFileSync(new URL("supabase/functions/chat/index.ts", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("monthly-spend RPC error logged", () => {
  assert.match(chat, /const \{ data: spentNow, error: spentErr \} = await supaAdmin\.rpc\("get_monthly_spend"/);
  assert.match(chat, /if \(spentErr\) console\.error\("chat: get_monthly_spend failed/);
});
t("auto-title failure logged", () => {
  assert.match(chat, /console\.error\("chat: auto-title failed, title omitted:"/);
});
t("testimonial eligibility + invoke errors logged", () => {
  assert.match(chat, /if \(eligErr\) console\.error\("chat: request_testimonial_if_eligible failed:"/);
  assert.match(chat, /const \{ error: testimonialErr \} = await supaAdmin\.functions\.invoke\("send-testimonial-request"/);
  assert.match(chat, /if \(testimonialErr\) console\.error\("chat: send-testimonial-request invoke failed:"/);
  assert.match(chat, /console\.error\("chat: testimonial eligibility check threw:"/);
});
t("memory update + extraction errors logged", () => {
  assert.match(chat, /const \{ error: memoryErr \} = await supaAdmin\.from\("profiles"\)\.update\(\{ memory: merged \}\)/);
  assert.match(chat, /if \(memoryErr\) console\.error\("chat: profiles memory update failed/);
  assert.match(chat, /console\.error\("chat: memory extraction failed:"/);
});
t("embed-content invoke errors logged both turns", () => {
  assert.match(chat, /const \{ error: embedUserErr \} = await supaAdmin\.functions\.invoke\("embed-content"/);
  assert.match(chat, /if \(embedUserErr\) console\.error\("chat: embed-content \(user memory\) invoke failed:"/);
  assert.match(chat, /const \{ error: embedAssistantErr \} = await supaAdmin\.functions\.invoke\("embed-content"/);
  assert.match(chat, /if \(embedAssistantErr\) console\.error\("chat: embed-content \(assistant memory\) invoke failed:"/);
  assert.match(chat, /console\.error\("chat: vector memory storage failed:"/);
});
console.log(`PASS ${n}/${n}`);
