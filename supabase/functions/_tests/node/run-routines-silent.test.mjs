// Run-routines silent errors (2026-12-29): user_routines updates,
// functions.invoke {error} fields, post-settle balance RPC logged;
// billed/completed run never failed by them.
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/run-routines-silent.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const src = readFileSync(new URL("supabase/functions/run-routines/index.ts", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("all 5 user_routines updates capture+log error", () => {
  for (const v of ["capUpdErr", "promptUpdErr", "noCredUpdErr", "doneUpdErr", "errUpdErr"]) {
    assert.match(src, new RegExp(`const \\{ error: ${v} \\} = await supaAdmin\\.from\\("user_routines"\\)\\.update\\(`));
    assert.match(src, new RegExp(`if \\(${v}\\) console\\.error\\("run-routines: user_routines update failed`));
  }
  assert.doesNotMatch(src, /^\s+await supaAdmin\.from\("user_routines"\)\.update\(/m);
});
t("invoke {error} fields logged (skip email, result email, chain)", () => {
  assert.match(src, /const \{ error: skipEmailErr \} = await supaAdmin\.functions\.invoke\("send-routine-result-email"/);
  assert.match(src, /if \(skipEmailErr\) console\.error\("run-routines: skip-notification invoke failed"/);
  assert.match(src, /const \{ error: resultEmailErr \} = await supaAdmin\.functions\.invoke\("send-routine-result-email"/);
  assert.match(src, /if \(resultEmailErr\) console\.error\("run-routines: send-routine-result-email invoke failed"/);
  assert.match(src, /const \{ error: chainInvokeErr \} = await supaAdmin\.functions\.invoke\("run-routines"/);
  assert.match(src, /if \(chainInvokeErr\) console\.error\("run-routines: chained step invoke failed"/);
});
t("post-settle balance RPC error logged", () => {
  assert.match(src, /const \{ data: newBal, error: newBalErr \} = await supaAdmin\.rpc\("get_credit_balance"/);
  assert.match(src, /if \(newBalErr\) console\.error\("run-routines: get_credit_balance failed/);
});
console.log(`PASS ${n}/${n}`);
