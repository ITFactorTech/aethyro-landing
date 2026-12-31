// loadConversation error honesty + stale-click race (2026-12-29): a failed
// conversation/messages query must toast instead of silently doing nothing,
// and a superseded load must not overwrite a newer click's selection.
// Run: node supabase/functions/_tests/node/load-conversation-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const src = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };
const slice = (a, b) => src.slice(src.indexOf(a), src.indexOf(b, src.indexOf(a)));
const s = slice("async function loadConversation(convId)", "function startNewChat");

t("silent error returns are gone", () => {
  assert.doesNotMatch(s, /if\(convR\.error\|\|!convR\.data\) return;/);
  assert.doesNotMatch(s, /if\(msgR\.error\) return;/);
});
t("conversation failure toasts err, distinct from messages failure", () => {
  assert.match(s, /if\(convR\.error\|\|!convR\.data\)\{ showToast\('Couldn\\'t open that conversation[^']*','err'\); return; \}/);
  assert.match(s, /if\(msgR\.error\|\|!msgValid\)\{ showToast\('Couldn\\'t load that conversation\\'s messages[^']*','err'\); return; \}/);
});
t("sequence token increments per call and guards both awaits", () => {
  assert.match(src, /var _loadConvSeq=0;/);
  assert.match(s, /var seq=\+\+_loadConvSeq;/);
  assert.equal((s.match(/if\(seq!==_loadConvSeq\) return;/g) || []).length, 2);
  assert.ok(s.indexOf("if(seq!==_loadConvSeq)") < s.indexOf("if(convR.error"));
  assert.ok(s.lastIndexOf("if(seq!==_loadConvSeq)") < s.indexOf("if(msgR.error"));
});
t("current chat cleared only after both queries succeed", () => {
  assert.ok(s.indexOf("if(msgR.error)") < s.indexOf("$('msgs').innerHTML='';"));
  assert.ok(s.indexOf("if(convR.error") < s.indexOf("$('msgs').innerHTML='';"));
});
t("setActiveConv only on the winning load", () => {
  assert.ok(s.lastIndexOf("if(seq!==_loadConvSeq)") < s.indexOf("setActiveConv(convId);"));
});
console.log(`load-conversation-honesty: ${n}/${n} PASS`);
