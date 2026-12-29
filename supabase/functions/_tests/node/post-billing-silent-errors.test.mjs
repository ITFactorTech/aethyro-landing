// Post-billing silent errors (2026-12-29): api-chat counter update +
// balance read, run-agent-task finalise update + balance read errors
// logged; billed response never failed by them.
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/post-billing-silent-errors.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const api = readFileSync(new URL("supabase/functions/api-chat/index.ts", root), "utf8");
const task = readFileSync(new URL("supabase/functions/run-agent-task/index.ts", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("api-chat counter update error logged", () => {
  assert.match(api, /const \{ error: counterErr \} = await supaAdmin\.from\("api_keys"\)\.update\(/);
  assert.match(api, /if \(counterErr\) console\.error\("api-chat: api_keys counter update failed"/);
});
t("api-chat post-billing balance error logged, low-credit skip visible", () => {
  assert.match(api, /const \{ data: newBalance, error: newBalErr \} = await supaAdmin\.rpc\("get_credit_balance"/);
  assert.match(api, /if \(newBalErr\) console\.error\("api-chat: post-billing balance lookup failed/);
});
t("run-agent-task finalise update error logged with task id and cost", () => {
  assert.match(task, /const \{ error: finaliseErr \} = await supaAdmin\.from\("agent_tasks"\)\.update\(/);
  assert.match(task, /if \(finaliseErr\) console\.error\(`run-agent-task: finalise update failed for task \$\{taskId\} \(billed \$\{cost\}\)`/);
});
t("run-agent-task post-billing balance error logged", () => {
  assert.match(task, /const \{ data: newBal, error: newBalErr \} = await supaAdmin\.rpc\("get_credit_balance"/);
  assert.match(task, /if \(newBalErr\) console\.error\("run-agent-task: post-billing balance lookup failed/);
});
console.log(`PASS ${n}/${n}`);
