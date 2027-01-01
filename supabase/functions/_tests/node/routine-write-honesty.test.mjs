// Routine toggle/delete + webhook-revoke write honesty (2026-12-29):
// a failed toggle must revert the switch, a failed delete must keep the
// card, and a failed webhook revoke must not re-present the same live
// token as if rotated.
// Run: node supabase/functions/_tests/node/routine-write-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const src = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };
const slice = (a, b) => src.slice(src.indexOf(a), src.indexOf(b, src.indexOf(a)));
const revoke = slice("$('webhookRevoke').addEventListener", "/* ── Tool call card rendering");
const tog = slice("var togBusy=false;", "var emailBtn=");
const del = slice("delBtn.textContent='Delete'", "actions.appendChild(togWrap)");

t("webhook revoke checks delete; failure toasts and never reopens", () => {
  assert.doesNotMatch(revoke, /^\s*await supabase\.from\('routine_webhooks'\)\.delete/m);
  assert.match(revoke, /dr=await supabase\.from\('routine_webhooks'\)\.delete\(\)\.eq\('routine_id',routineId\)\.select\('id,routine_id'\);/);
  const err = revoke.slice(revoke.indexOf("if(!webhookRevokeRow(dr,routineId))"), revoke.indexOf("openWebhookModal(routineId);", revoke.indexOf("if(!webhookRevokeRow(dr,routineId))")));
  assert.match(err, /showToast\('Could not revoke that webhook — the URL above still works\. Try again\.','err'\);/);
  assert.match(err, /return;/);
});
t("toggle is guarded against rapid clicks and checks the update", () => {
  assert.match(tog, /if\(togBusy\) return; togBusy=true;/);
  assert.doesNotMatch(tog, /^\s*await supabase\.from\('user_routines'\)\.update\(\{enabled:/m);
  assert.match(tog, /ur=await supabase\.from\('user_routines'\)\.update\(\{enabled:next\}\)\.eq\('id',rt\.id\)\.select\('id'\);/);
  assert.match(tog, /togBusy=false;/);
});
t("toggle failure reverts model, track, label and title, then toasts", () => {
  assert.match(tog, /var paint=function\(on\)\{[^}]*togWrap\.title=on\?'Click to disable':'Click to enable'; \};/);
  const err = tog.slice(tog.indexOf("else if(!routineWriteRow(ur,rt.id))"));
  assert.match(err, /rt\.enabled=prev; paint\(prev\);/);
  assert.match(err, /showToast\('Could not '\+\(next\?'enable':'disable'\)\+' that routine — it is still '\+\(prev\?'on':'off'\)\+'\.','err'\);/);
});
t("routine delete checks result; failure keeps card and re-enables", () => {
  assert.doesNotMatch(del, /^\s*await supabase\.from\('user_routines'\)\.delete/m);
  assert.match(del, /dr=await supabase\.from\('user_routines'\)\.delete\(\)\.eq\('id',rt\.id\)\.select\('id'\);/);
  const err = del.slice(del.indexOf("if(!routineWriteRow(dr,rt.id))"), del.indexOf("card.style.opacity"));
  assert.match(err, /delBtn\.disabled=false;/);
  assert.match(err, /showToast\('Could not delete that routine — it still exists and may still run\.','err'\); return;/);
});
t("delete side effects (card removal, stats) run only after success check", () => {
  assert.ok(del.indexOf("if(!routineWriteRow(dr,rt.id))") < del.indexOf("card.style.opacity='0'"));
  assert.ok(del.indexOf("card.style.opacity='0'") < del.indexOf("loadIntelStats();"));
});
console.log(`routine-write-honesty: ${n}/${n} PASS`);
