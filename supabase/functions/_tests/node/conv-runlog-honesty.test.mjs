// Conversation-list + run-log load-error honesty (2026-12-29): a failed
// conversations query must not silently blank/stale the sidebar, and a
// failed routine_run_log query must not render "No run history yet."
// Run: node supabase/functions/_tests/node/conv-runlog-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const src = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };
const slice = (a, b) => src.slice(src.indexOf(a), src.indexOf(b, src.indexOf(a)));

t("conversation list: silent error return is gone", () => {
  const s = slice("async function loadConversationList", "function makeConvItem");
  assert.doesNotMatch(s, /if\(r\.error\|\|!r\.data\) return;/);
  assert.match(s, /if\(r\.error\|\|!Array\.isArray\(r\.data\)\)\{/);
});
t("conversation list: first-load error is distinct from empty state", () => {
  const s = slice("async function loadConversationList", "Conversation search (client-side filter)");
  assert.match(s, /Couldn\\'t load your conversations — check your connection and refresh\./);
  assert.ok(s.indexOf("load your conversations") < s.indexOf("No conversations yet."));
});
t("conversation list: refresh failure keeps stale list + err toast", () => {
  const s = slice("async function loadConversationList", "function makeConvItem");
  assert.match(s, /if\(_allConvs\.length\)\{ showToast\('Couldn\\'t refresh your conversations[^']*','err'\); \}/);
  assert.match(s, /_allConvs=r\.data\.slice\(0,CONV_LIST_LIMIT\);/);
});
t("run log: query error sets runLogFailed before grouping rows", () => {
  const s = slice("async function loadRoutines", "async function loadCommunityRoutines");
  assert.match(s, /var runLogFailed=false;/);
  assert.match(s, /if\(logRes\.error\|\|!Array\.isArray\(logRes\.data\)\) runLogFailed=true;/);
  assert.ok(s.indexOf("if(logRes.error||!Array.isArray(logRes.data))") < s.indexOf("logRes.data.slice(0,RUN_LOG_LIMIT)"));
});
t("run history: failed log shows retry text, empty only when truly empty", () => {
  const s = slice("async function loadRoutines", "async function loadCommunityRoutines");
  assert.match(s, /runLogFailed\?'Couldn\\'t load run history — reopen this panel to retry\.':runLogMayHaveOlder\?'No recent runs in the window loaded here — older runs may exist\.':'No run history yet\.'/);
  assert.doesNotMatch(s, /historyList\.innerHTML='<div[^']*'>No run history yet\.<\/div>';/);
});
console.log(`conv-runlog-honesty: ${n}/${n} PASS`);
