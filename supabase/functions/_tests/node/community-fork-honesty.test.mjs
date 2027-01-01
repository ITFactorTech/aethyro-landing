// Community gallery/fork honesty (2026-12-30): a thrown gallery query
// never hangs on Loading or reads as empty, and an unconfirmed fork
// (thrown or null id) never toasts success in chat.html.
// Run: node supabase/functions/_tests/node/community-fork-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const page = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("gallery: thrown query becomes couldn't-load, not Loading/empty", () => {
  assert.match(page, /try\{\s*r=await supabase\.from\('user_routines'\)\.select\('id,name,prompt,schedule,model,fork_count,user_id'\)/);
  assert.match(page, /\}catch\(e\)\{ r=\{data:null,error:e\}; \}/);
  const catchIdx = page.indexOf("catch(e){ r={data:null,error:e}; }");
  const emptyIdx = page.indexOf("No public routines yet");
  assert.ok(catchIdx > -1 && emptyIdx > catchIdx, "error path precedes confirmed-empty");
});

t("fork: success toast only on a returned uuid string", () => {
  assert.match(page, /if\(!fr\.data \|\| typeof fr\.data !== 'string'\)\{/);
  const guardIdx = page.indexOf("typeof fr.data !== 'string'");
  const toastIdx = page.indexOf("Forked into your routines (disabled by default)");
  assert.ok(guardIdx > -1 && toastIdx > guardIdx, "id guard precedes success toast");
});

t("fork: confirmed error vs thrown-unknown wording distinct, button reset", () => {
  assert.match(page, /if\(fr\.error\)\{ confirmedError=true; throw fr\.error; \}/);
  assert.match(page, /confirmedError \? 'Could not fork routine — nothing was forked, please try again\.'/);
  assert.match(page, /could not confirm whether that fork went through — check your routines before forking again/);
  // reset on null-data and on catch; success settles as Forked, not Forking…
  assert.equal((page.match(/forkBtn\.disabled=false; forkBtn\.textContent='Fork';/g) || []).length, 2);
  assert.match(page, /forkBtn\.textContent='Forked ✓';/);
});
console.log(`${n}/${n} PASS`);
