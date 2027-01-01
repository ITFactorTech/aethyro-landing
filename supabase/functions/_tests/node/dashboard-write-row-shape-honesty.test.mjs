// Dashboard write-row honesty (2027-01-01 q30 1606): auto-topup
// turn-off, spend-cap set/remove, and API-key revoke claimed success
// on error:null alone. PostgREST/RLS returns error:null with zero
// rows when the row is not visible/writable, so each could falsely
// claim a money/security state change that never landed. All four
// now select the returned row and require exactly one row with this
// user's/key's id and the written field at its expected value.
// Run: node supabase/functions/_tests/node/dashboard-write-row-shape-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const dash = readFileSync(new URL("app/dashboard.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("all four writes select returned rows", () => {
  assert.ok(dash.includes("update({ auto_topup_enabled: false }).eq('id', user.id).select('id,auto_topup_enabled')"));
  assert.ok(dash.includes("update({ monthly_spend_cap_credits: val }).eq('id', user.id).select('id,monthly_spend_cap_credits')"));
  assert.ok(dash.includes("update({ monthly_spend_cap_credits: null }).eq('id', user.id).select('id,monthly_spend_cap_credits')"));
  assert.ok(dash.includes("from('api_keys').delete().eq('id', revokeId).select('id')"));
  assert.ok(!dash.includes("from('api_keys').delete().eq('id', btn.getAttribute('data-revoke'));"));
});
t("success claims gated behind row helpers", () => {
  assert.ok(dash.includes("if(!profileWriteRow(r, user.id, 'auto_topup_enabled', false))"));
  assert.ok(dash.includes("if(!profileWriteRow(r, user.id, 'monthly_spend_cap_credits', val))"));
  assert.ok(dash.includes("if(!profileWriteRow(r, user.id, 'monthly_spend_cap_credits', null))"));
  assert.ok(dash.includes("if(!apiKeyRevokeRow(r, revokeId))"));
  assert.ok(dash.includes("treat it as still on until then"));
  assert.ok(dash.includes("treat it as still live until then"));
});

// Exercise the actual helpers extracted from the page.
const grab = (name) => {
  const m = dash.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n      \\}`));
  assert.ok(m, name + " found");
  return eval(`(${m[0].replace("function " + name, "function")})`);
};
const profileWriteRow = grab("profileWriteRow");
const apiKeyRevokeRow = grab("apiKeyRevokeRow");

t("profileWriteRow accepts only exact confirmed row", () => {
  assert.ok(profileWriteRow({ error: null, data: [{ id: "u1", auto_topup_enabled: false }] }, "u1", "auto_topup_enabled", false));
  assert.ok(profileWriteRow({ error: null, data: [{ id: "u1", monthly_spend_cap_credits: null }] }, "u1", "monthly_spend_cap_credits", null));
  assert.equal(profileWriteRow({ error: null, data: [] }, "u1", "auto_topup_enabled", false), null); // 0-row RLS
  assert.equal(profileWriteRow({ error: null, data: [{ id: "u1", auto_topup_enabled: true }] }, "u1", "auto_topup_enabled", false), null);
  assert.equal(profileWriteRow({ error: null, data: [{ id: "u2", auto_topup_enabled: false }] }, "u1", "auto_topup_enabled", false), null);
  assert.equal(profileWriteRow({ error: null, data: [{ id: "u1", monthly_spend_cap_credits: "200" }] }, "u1", "monthly_spend_cap_credits", 200), null);
  assert.equal(profileWriteRow({ error: { message: "x" }, data: [{ id: "u1", auto_topup_enabled: false }] }, "u1", "auto_topup_enabled", false), null);
  assert.equal(profileWriteRow(null, "u1", "auto_topup_enabled", false), null);
  assert.equal(profileWriteRow({ error: null, data: [{ id: "u1", auto_topup_enabled: false }, { id: "u1", auto_topup_enabled: false }] }, "u1", "auto_topup_enabled", false), null);
});
t("apiKeyRevokeRow accepts only exact deleted row", () => {
  assert.ok(apiKeyRevokeRow({ error: null, data: [{ id: "k1" }] }, "k1"));
  assert.equal(apiKeyRevokeRow({ error: null, data: [] }, "k1"), null); // 0-row RLS: key may still be live
  assert.equal(apiKeyRevokeRow({ error: null, data: [{ id: "k2" }] }, "k1"), null);
  assert.equal(apiKeyRevokeRow({ error: null, data: [{ id: "k1" }] }, ""), null);
  assert.equal(apiKeyRevokeRow({ error: { message: "x" }, data: [{ id: "k1" }] }, "k1"), null);
});
console.log(`dashboard-write-row-shape-honesty: ${n}/${n} PASS`);
