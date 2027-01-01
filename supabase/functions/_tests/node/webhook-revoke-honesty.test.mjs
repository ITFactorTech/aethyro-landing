// Webhook-revoke honesty (2026-12-30): routine webhook revoke in
// chat.html confirms a returned (deleted) row before regenerating —
// a 0-row delete must not re-present the same live token as rotated,
// and a thrown delete gets unknown-outcome wording, not still-works.
// Run: node supabase/functions/_tests/node/webhook-revoke-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const src = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };
const rev = src.slice(src.indexOf("$('webhookRevoke').addEventListener"),
  src.indexOf("/* ── Tool call card rendering", src.indexOf("$('webhookRevoke').addEventListener")));

t("revoke delete confirms a returned row, bare delete gone", () => {
  assert.match(rev, /from\('routine_webhooks'\)\.delete\(\)\.eq\('routine_id',routineId\)\.select\('id,routine_id'\)/);
  assert.doesNotMatch(rev, /\.eq\('routine_id',routineId\);/);
  assert.match(rev, /if\(!webhookRevokeRow\(dr,routineId\)\)\{/);
});

t("error or 0-row never reopens, still-works wording", () => {
  const fail = rev.slice(rev.indexOf("if(!webhookRevokeRow(dr,routineId))"), rev.indexOf("openWebhookModal(routineId);", rev.indexOf("if(!webhookRevokeRow(dr,routineId))")));
  assert.match(fail, /the URL above still works\. Try again\./);
  assert.match(fail, /return;\s*\}/);
  // reopen happens exactly once, after the failure guard
  assert.equal((rev.match(/openWebhookModal\(routineId\);/g) || []).length, 1);
  assert.ok(rev.indexOf("if(!webhookRevokeRow(dr,routineId))") < rev.indexOf("openWebhookModal(routineId);"));
});

t("thrown delete: unknown wording distinct from refused", () => {
  assert.match(rev, /catch\(e\)\{ dr=\{error:e,thrown:true\}; \}/);
  assert.match(rev, /if\(dr&&dr\.thrown\) showToast\('Could not confirm whether that webhook was revoked/);
  // still-works claim appears once, only on the refused branch
  assert.equal((rev.match(/still works/g) || []).length, 1);
});
console.log(`${n}/${n} PASS`);
