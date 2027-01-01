// Webhook-revoke row-shape honesty (2027-01-01 q30 0006): revoke
// checked only dr.error/!data/!data.length truthiness, so a
// string/object payload or an array with a missing, non-string, or
// other routine's row falsely confirmed revocation and the modal
// reopened presenting a URL as rotated while the old token could
// still be live. routine_id is unique and the delete selects
// id,routine_id without .single(), so only exactly one deleted row
// bound to this routine confirms it.
// Run: node supabase/functions/_tests/node/webhook-revoke-row-shape-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const html = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

const start = html.indexOf("function webhookRevokeRow(r, routineId){");
const end = html.indexOf("\n  async function saveMessage", start);
assert.ok(start > 0 && end > start);
const factory = new Function(html.slice(start, end) +
  "\nreturn {webhookRevokeRow};");
const { webhookRevokeRow } = factory();
const row = { id: "w-123", routine_id: "r-123" };
const ok = (data) => ({ data, error: null });

t("single matching deleted row confirms", () =>
  assert.deepEqual(webhookRevokeRow(ok([row]), "r-123"), row));
t("error result never confirms, even with data", () =>
  assert.equal(webhookRevokeRow({ data: [row], error: { message: "x" } }, "r-123"), null));
t("null result/data is unconfirmed, no throw", () => {
  assert.equal(webhookRevokeRow(null, "r-123"), null);
  assert.equal(webhookRevokeRow(ok(null), "r-123"), null);
});
t("string/object data is unconfirmed", () => {
  assert.equal(webhookRevokeRow(ok("w-123"), "r-123"), null);
  assert.equal(webhookRevokeRow(ok({ length: 1 }), "r-123"), null);
  assert.equal(webhookRevokeRow(ok(row), "r-123"), null);
});
t("empty/multi-row array is unconfirmed", () => {
  assert.equal(webhookRevokeRow(ok([]), "r-123"), null);
  assert.equal(webhookRevokeRow(ok([row, row]), "r-123"), null);
});
t("missing/non-string id or missing/wrong routine_id is unconfirmed", () => {
  assert.equal(webhookRevokeRow(ok([{ routine_id: "r-123" }]), "r-123"), null);
  assert.equal(webhookRevokeRow(ok([{ id: 42, routine_id: "r-123" }]), "r-123"), null);
  assert.equal(webhookRevokeRow(ok([{ id: "w-123" }]), "r-123"), null);
  assert.equal(webhookRevokeRow(ok([{ id: "w-123", routine_id: "r-other" }]), "r-123"), null);
  assert.equal(webhookRevokeRow(ok([row]), ""), null);
  assert.equal(webhookRevokeRow(ok([row]), null), null);
});
t("revoke site guarded, select binds routine_id, no dr.data trust", () => {
  const rev = html.slice(html.indexOf("$('webhookRevoke').addEventListener"),
    html.indexOf("/* ── Tool call card rendering", html.indexOf("$('webhookRevoke').addEventListener")));
  assert.match(rev, /\.delete\(\)\.eq\('routine_id',routineId\)\.select\('id,routine_id'\)/);
  assert.equal((rev.match(/webhookRevokeRow\(dr,routineId\)/g) || []).length, 1);
  assert.doesNotMatch(rev, /dr\.data/);
  assert.match(rev, /if\(dr&&dr\.thrown\)/);
});
console.log(`${n}/${n} PASS`);
