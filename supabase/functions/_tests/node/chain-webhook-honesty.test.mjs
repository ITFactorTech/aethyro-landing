// Chain-select revert + webhook-modal select-error honesty (2026-12-29):
// a failed chain update must revert the select to the DB value, and a
// webhook select error must not fall through to insert (which could mint
// a second token while a live one exists). Stale modal loads must not
// overwrite a newer open with the wrong routine's URL.
// Run: node supabase/functions/_tests/node/chain-webhook-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const src = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };
const slice = (a, b) => src.slice(src.indexOf(a), src.indexOf(b, src.indexOf(a)));
const hook = slice("var currentWebhookRoutineId=null;", "$('webhookClose')");
const chain = slice("chainSel.addEventListener('change'", "var delBtn=");

t("webhook select error toasts and closes before any insert", () => {
  const err = hook.indexOf("if(r.error)");
  assert.ok(err > 0 && err < hook.indexOf(".insert("));
  assert.match(hook, /if\(r\.error\)\{ showToast\('Could not load that webhook — try again\.','err'\); closeWebhookModal\(\); return; \}/);
});
t("webhook insert only on clean no-token path", () => {
  assert.ok(hook.indexOf("var token=r.data&&r.data.token;") < hook.indexOf("if(!token){"));
  assert.ok(hook.indexOf("if(!token){") < hook.indexOf(".insert("));
});
t("webhook modal is sequence-guarded, close invalidates in-flight load", () => {
  assert.match(hook, /var seq=\+\+_webhookSeq;/);
  assert.equal((hook.match(/if\(seq!==_webhookSeq\) return;/g) || []).length, 2);
  assert.match(hook, /function closeWebhookModal\(\)\{ _webhookSeq\+\+;/);
});
t("chain select disabled in flight, re-enabled after", () => {
  assert.match(chain, /chainSel\.disabled=true;/);
  assert.ok(chain.indexOf("chainSel.disabled=true;") < chain.indexOf("await supabase"));
  assert.ok(chain.indexOf("await supabase") < chain.indexOf("chainSel.disabled=false;"));
});
t("chain failure reverts select to DB value and toasts unchanged", () => {
  assert.match(chain, /if\(!routineWriteRow\(ur,rt\.id\)\)\{ chainSel\.value=rt\.next_routine_id\|\|''; showToast\('Could not update chain — it is unchanged\.','err'\); return; \}/);
});
t("chain success updates model before toast/reload", () => {
  assert.ok(chain.indexOf("rt.next_routine_id=newTarget;") > chain.indexOf("if(!routineWriteRow(ur,rt.id))"));
  assert.ok(chain.indexOf("rt.next_routine_id=newTarget;") < chain.indexOf("loadRoutines();"));
});
console.log(`chain-webhook-honesty: ${n}/${n} PASS`);
