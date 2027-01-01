// Message-persist + auto-title honesty (2026-12-30): saveMessage
// confirms a returned id before reporting success and a failed/thrown
// insert reads as unconfirmed; the auto-title update is awaited and
// the UI only shows the AI title once a row confirms it landed.
// Run: node supabase/functions/_tests/node/message-persist-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const src = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };
const save = src.slice(src.indexOf("async function saveMessage"),
  src.indexOf("/* ── Render a bubble ── */"));
const title = src.slice(src.indexOf("/* Auto-title:"),
  src.indexOf("} else if(!bubble.classList.contains('error')){"));

t("saveMessage confirms returned id before returning true", () => {
  assert.match(save, /from\('messages'\)\.insert\(\{conversation_id:convId, role:role, content:content\}\)\.select\('id'\)\.single\(\);/);
  const guard = save.indexOf("if(!savedMessageRow(r))"); // strengthened 2026-12-31 2236: non-empty string id row
  const ok = save.indexOf("return true;");
  assert.ok(guard > 0 && guard < ok);
});

t("failed/thrown save is unconfirmed, not claimed unsaved", () => {
  assert.match(save, /Couldn\\'t confirm that message saved/);
  assert.doesNotMatch(save, /Couldn\\'t save that message/);
});

t("auto-title update is awaited with select, no fire-and-forget", () => {
  assert.match(title, /var tr=await supabase\.from\('conversations'\)\.update\(\{title:aiTitle\}\)\.eq\('id',convId\)\.select\('id'\);/);
  assert.doesNotMatch(title, /^\s*supabase\.from\('conversations'\)\.update/m);
});

t("UI shows AI title only after a confirmed row", () => {
  const guard = title.indexOf("if(!titleUpdateRow(tr,convId)) return;"); // strengthened 2026-12-31 2306: exactly one row with id === convId
  const ui = title.indexOf("sidebarTitle.textContent=aiTitle");
  assert.ok(guard > 0 && guard < ui);
  assert.match(title, /if\(currentConvId===convId\) \$\('chatTitle'\)\.textContent=aiTitle;/);
});
console.log(`${n}/${n} PASS`);
