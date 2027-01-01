// Rename + saveMessage write honesty (2026-12-29): a failed rename must
// revert the optimistic title and toast; a failed message insert must
// toast and never throw past its callers (send / billed reply).
// Run: node supabase/functions/_tests/node/rename-savemessage-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const src = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };
const slice = (a, b) => src.slice(src.indexOf(a), src.indexOf(b, src.indexOf(a)));
const ren = slice("function startRename(c,el,titleSpan)", "function renderConvList");
const save = slice("async function saveMessage(convId, role, content)", "/* ── Render a bubble");

t("rename update result is checked, unchecked await gone", () => {
  assert.doesNotMatch(ren, /^\s*await supabase\.from\('conversations'\)\.update/m);
  assert.match(ren, /r=await supabase\.from\('conversations'\)\.update\(\{title:newTitle\}\)\.eq\('id',c\.id\)\.select\('id'\);/);
  assert.match(ren, /if\(r\.error\|\|!_rowOk\)\{/); // gate strengthened 2026-12-31 q30 2036
});
t("rename failure reverts sidebar, model, and header, then toasts", () => {
  const err = ren.slice(ren.indexOf("if(r.error||"));
  assert.match(err, /titleSpan\.textContent=oldTitle;/);
  assert.match(err, /c\.title=oldTitle;/);
  assert.match(err, /if\(currentConvId===c\.id\) \$\('chatTitle'\)\.textContent=oldTitle;/);
  assert.match(err, /showToast\('Couldn\\'t rename that conversation[^']*','err'\);/);
});
t("commit runs once; Escape cannot re-enter via blur", () => {
  assert.match(ren, /var _renameDone=false;/);
  assert.match(ren, /if\(_renameDone\) return; _renameDone=true;/);
  assert.match(ren, /if\(e\.key==='Escape'\)\{ _renameDone=true; el\.replaceChild\(titleSpan,input\); \}/);
});
t("saveMessage checks insert error and returns false instead of throwing", () => {
  assert.doesNotMatch(save, /^\s*await supabase\.from\('messages'\)\.insert/m);
  assert.match(save, /var r=await supabase\.from\('messages'\)\.insert/);
  // Strengthened 2026-12-30 (message-persist arm): returned id required,
  // failure wording unconfirmed rather than claimed unsaved.
  assert.match(save, /if\(!savedMessageRow\(r\)\) throw/); // strengthened 2026-12-31 2236
  assert.match(save, /catch\(e\)\{[\s\S]*showToast\('Couldn\\'t confirm that message saved[^']*','err'\);[\s\S]*return false;/);
  assert.match(save, /return true;/);
});
t("both saveMessage call sites still await it (user pre-send, assistant post-bill)", () => {
  assert.equal((src.match(/await saveMessage\(convId,'(user|assistant)',/g) || []).length, 2);
});
console.log(`rename-savemessage-honesty: ${n}/${n} PASS`);
