// Workspace-context honesty (2026-12-29): a failed load never reads as
// "no context saved" (no nudge, no blind overwrite), a 0-row update
// never toasts saved, and a thrown save is unknown, not refusal.
// Run: node supabase/functions/_tests/node/workspace-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const chat = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("load: error/thrown flags unknown, PGRST116 is confirmed empty", () => {
  assert.match(chat, /if\(r\.error && r\.error\.code!=='PGRST116'\) throw r\.error;/);
  assert.match(chat, /\}catch\(e\)\{ workspaceContextUnknown = true; \}/);
  assert.ok(!chat.includes("}catch(e){ workspaceContext = null; }"));
});
t("load: nudge only on confirmed-empty, button title notes failure", () => {
  assert.match(chat, /if\(!workspaceContext && !workspaceContextUnknown\)\{/);
  assert.match(chat, /Workspace context could not load — open to retry/);
});
t("modal: reopening retries load, save paused while unknown", () => {
  assert.match(chat, /async function openWorkspaceModal\(\)\{\s*if\(workspaceContextUnknown\) await loadWorkspaceContext\(\);/);
  assert.match(chat, /Couldn't load your saved context, so saving is paused/);
  assert.match(chat, /\$\('wmSave'\)\.disabled = len > WM_MAX \|\| workspaceContextUnknown;/);
  assert.match(chat, /if\(workspaceContextUnknown\)\{ showToast\("Couldn't load your saved context — reopen to retry before saving", 'err'\); return; \}/);
});
t("save: row-checked update, 0 rows never toasts saved", () => {
  assert.match(chat, /\}\)\.eq\('id', session\.user\.id\)\.select\('id'\);/);
  assert.match(chat, /if\(r && Array\.isArray\(r\.data\) && r\.data\.length===0\)\{ showToast\('Could not save — your profile row was not found, so nothing was stored', 'err'\); return; \}/);
  assert.match(chat, /if\(!workspaceSaveRow\(r, session\.user\.id\)\)/);
});
t("save: confirmed error vs thrown-unknown distinct, truth re-read", () => {
  assert.match(chat, /if\(r && r\.error\)\{ confirmedError = true; throw r\.error; \}/);
  assert.match(chat, /if\(confirmedError\) showToast\('Could not save — please try again', 'err'\);/);
  assert.match(chat, /Save outcome unknown — reopening Workspace will show what is actually saved/);
});
console.log(`${n}/${n} PASS`);
