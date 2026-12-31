// Load-conversation messages honesty (2026-12-30 q30): loadConversation
// guarded only msgR.error, so null/non-array data reached
// msgR.data.forEach AFTER clearing msgs/history and threw with the
// current chat destroyed; malformed rows threw mid-render or polluted
// the history sent to the chat API; both awaits were uncaught; and the
// unbounded ascending select let a server row cap silently drop the
// newest messages. Validate before clearing, catch thrown fetches,
// and bound the fetch newest-first with a sentinel + disclosure.
// Run: node supabase/functions/_tests/node/load-conversation-messages-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const src = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };
const slice = (a, b) => src.slice(src.indexOf(a), src.indexOf(b, src.indexOf(a)));
const s = slice("async function loadConversation(convId)", "function startNewChat");

t("thrown fetches caught for both queries, seq guard still first", () => {
  assert.match(s, /try\{ convR=await supabase\.from\('conversations'\)/);
  assert.match(s, /catch\(e\)\{ convR=\{error:e\}; \}/);
  assert.match(s, /catch\(e\)\{ msgR=\{error:e\}; \}/);
  assert.equal((s.match(/if\(seq!==_loadConvSeq\) return;/g) || []).length, 2);
});
t("bounded newest-first fetch with sentinel, no unbounded ascending", () => {
  assert.match(src, /var MSG_LOAD_LIMIT=500;/);
  assert.match(s, /\.order\('created_at',\{ascending:false\}\)\n\s*\.limit\(MSG_LOAD_LIMIT \+ 1\);/);
  assert.doesNotMatch(s, /ascending:true/);
  assert.match(s, /var msgTruncated=msgRows\.length>MSG_LOAD_LIMIT;/);
  assert.match(s, /var loadedMsgs=msgRows\.slice\(0,MSG_LOAD_LIMIT\)\.reverse\(\);/);
});
t("error/non-array/malformed row toasts before clearing current chat", () => {
  assert.match(s, /var msgRows=\(msgR && Array\.isArray\(msgR\.data\)\) \? msgR\.data : null;/);
  assert.match(s, /typeof m\.role==='string' && m\.role!=='' && typeof m\.content==='string'/);
  assert.match(s, /if\(msgR\.error\|\|!msgValid\)\{ showToast\('Couldn\\'t load that conversation\\'s messages[^']*','err'\); return; \}/);
  assert.ok(s.indexOf("if(msgR.error||!msgValid)") < s.indexOf("$('msgs').innerHTML='';"));
  assert.ok(s.indexOf("if(msgR.error||!msgValid)") < s.indexOf("history=[];"));
  assert.doesNotMatch(s, /msgR\.data\.forEach/);
});
t("truncation disclosed only on sentinel, no total claimed", () => {
  assert.match(s, /if\(msgTruncated\)\{/);
  assert.match(s, /'Showing the '\+MSG_LOAD_LIMIT\+' most recent messages — older messages exist but aren\\'t shown here or included in the context for new replies\.'/);
  assert.ok(s.indexOf("if(msgTruncated){") < s.indexOf("loadedMsgs.forEach"));
});
t("valid rows render chronologically into history unchanged", () => {
  assert.match(s, /loadedMsgs\.forEach\(function\(m\)\{\n\s*addMessage\(m\.role, m\.content\);\n\s*history\.push\(\{role:m\.role, content:m\.content\}\);\n\s*\}\);/);
});
console.log(`load-conversation-messages-honesty: ${n}/${n} PASS`);
