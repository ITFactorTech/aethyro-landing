// Webhook-open honesty (2026-12-30): openWebhookModal in chat.html
// maps thrown select/insert to its error branches (no modal stuck on
// "Loading…") and never presents a token=undefined URL as live.
// Run: node supabase/functions/_tests/node/webhook-open-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const src = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };
const open = src.slice(src.indexOf("async function openWebhookModal"),
  src.indexOf("function closeWebhookModal"));

t("thrown select maps to could-not-load close, not stuck Loading", () => {
  assert.match(open, /var r; try\{ r=await supabase\.from\('routine_webhooks'\)\.select\('token'\)\.eq\('routine_id',routineId\)\.maybeSingle\(\); \}catch\(e\)\{ r=\{error:e\}; \}/);
  assert.match(open, /if\(r\.error\)\{ showToast\('Could not load that webhook/);
  assert.doesNotMatch(open, /^\s*var r=await/m);
});

t("thrown insert maps to could-not-create close", () => {
  assert.match(open, /var ins; try\{ ins=await supabase\.from\('routine_webhooks'\)\.insert\(\{routine_id:routineId\}\)\.select\('token'\)\.single\(\); \}catch\(e\)\{ ins=\{error:e\}; \}/);
  assert.doesNotMatch(open, /^\s*var ins=await/m);
});

t("tokenless insert success never builds the URL", () => {
  const guard = open.indexOf("if(typeof token!=='string'||!token){ showToast('Could not create webhook'");
  const url = open.indexOf("webhook-routine-trigger?token=");
  assert.ok(guard > 0 && guard < url);
  // URL built exactly once, after both error guards
  assert.equal((open.match(/webhook-routine-trigger\?token=/g) || []).length, 1);
  assert.ok(open.indexOf("if(ins.error)") < guard);
});
console.log(`${n}/${n} PASS`);
