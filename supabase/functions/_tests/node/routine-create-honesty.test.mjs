// Routine-create honesty (2026-12-30): both user_routines inserts in
// chat.html confirm a returned id before claiming creation, never show
// raw error messages, and a thrown insert reads as unconfirmed (retry
// could duplicate a scheduled, credit-spending routine).
// Run: node supabase/functions/_tests/node/routine-create-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const src = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };
const briefing = src.slice(src.indexOf("async function openDailyBriefingFlow"),
  src.indexOf("var tryDailyBriefingBtn"));
const form = src.slice(src.indexOf("$('routineForm').addEventListener"),
  src.indexOf("/* Integrations forms */"));

t("daily briefing confirms returned id before success toast", () => {
  assert.match(briefing, /email_on_result:true\s*\}\)\.select\('id,user_id'\)\.single\(\);/);
  const guard = briefing.indexOf("if(!routineInsertRow(r, session.user.id))");
  const ok = briefing.indexOf("Daily briefing scheduled");
  assert.ok(guard > 0 && guard < ok);
  assert.doesNotMatch(briefing, /r\.error\.message/);
});

t("thrown briefing insert is unconfirmed, opens routines to verify", () => {
  assert.match(briefing, /catch\(e\)\{ showToast\('Briefing schedule unconfirmed — check Routines before retrying/);
  assert.doesNotMatch(briefing, /showToast\('Could not schedule briefing','err'\)/);
});

t("routine form confirms returned id before clearing/success", () => {
  assert.match(form, /email_on_result:\$\('routineEmailOnResult'\)\.checked\}\)\.select\('id,user_id'\)\.single\(\);/);
  const guard = form.indexOf("if(!routineInsertRow(r, session.user.id))");
  const clear = form.indexOf("$('routineName').value=''");
  const ok = form.indexOf("created','ok')");
  assert.ok(guard > 0 && guard < clear && clear < ok);
  assert.doesNotMatch(form, /r\.error\.message/);
});

t("thrown form insert is unconfirmed and refreshes list", () => {
  assert.match(form, /catch\(e\)\{ showToast\('Routine save unconfirmed — check the list below before retrying/);
  assert.match(form, /may already be saved','err'\); loadRoutines\(\);/);
});
console.log(`${n}/${n} PASS`);
