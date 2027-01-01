// Profile-forget row-shape honesty (2027-01-01 q30 0106): fact
// forget checked only ur.error/!data/!data.length truthiness, so a
// string/object payload or an array with a missing, non-string, or
// other user's row falsely confirmed forgetting and the chip was
// removed while the fact could still be saved and injected as
// learned context. The update filters profiles on the session user
// id and selects id,memory without .single(), so only exactly one
// returned row for this user whose stored memory no longer
// contains the key confirms it.
// Run: node supabase/functions/_tests/node/profile-forget-row-shape-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const html = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

const start = html.indexOf("function profileForgetRow(r, userId, key){");
const end = html.indexOf("\n  async function saveMessage", start);
assert.ok(start > 0 && end > start);
const factory = new Function(html.slice(start, end) +
  "\nreturn {profileForgetRow};");
const { profileForgetRow } = factory();
const row = { id: "u-123", memory: { city: "Cartersville" } };
const ok = (data) => ({ data, error: null });

t("single matching row with key absent confirms", () =>
  assert.deepEqual(profileForgetRow(ok([row]), "u-123", "name"), row));
t("error result never confirms, even with data", () =>
  assert.equal(profileForgetRow({ data: [row], error: { message: "x" } }, "u-123", "name"), null));
t("null result/data is unconfirmed, no throw", () => {
  assert.equal(profileForgetRow(null, "u-123", "name"), null);
  assert.equal(profileForgetRow(ok(null), "u-123", "name"), null);
});
t("string/object data is unconfirmed", () => {
  assert.equal(profileForgetRow(ok("u-123"), "u-123", "name"), null);
  assert.equal(profileForgetRow(ok({ length: 1 }), "u-123", "name"), null);
  assert.equal(profileForgetRow(ok(row), "u-123", "name"), null);
});
t("empty/multi-row array is unconfirmed", () => {
  assert.equal(profileForgetRow(ok([]), "u-123", "name"), null);
  assert.equal(profileForgetRow(ok([row, row]), "u-123", "name"), null);
});
t("wrong id, empty userId/key, key present, malformed memory unconfirmed", () => {
  assert.equal(profileForgetRow(ok([{}]), "u-123", "name"), null);
  assert.equal(profileForgetRow(ok([{ id: 42, memory: {} }]), "u-123", "name"), null);
  assert.equal(profileForgetRow(ok([{ id: "u-other", memory: {} }]), "u-123", "name"), null);
  assert.equal(profileForgetRow(ok([row]), "", "name"), null);
  assert.equal(profileForgetRow(ok([row]), "u-123", ""), null);
  assert.equal(profileForgetRow(ok([row]), null, null), null);
  assert.equal(profileForgetRow(ok([{ id: "u-123", memory: { name: "Terry" } }]), "u-123", "name"), null);
  assert.equal(profileForgetRow(ok([{ id: "u-123", memory: null }]), "u-123", "name"), null);
  assert.equal(profileForgetRow(ok([{ id: "u-123", memory: [] }]), "u-123", "name"), null);
  assert.equal(profileForgetRow(ok([{ id: "u-123" }]), "u-123", "name"), null);
});
t("forget site guarded, no ur.data trust", () => {
  const site = html.slice(html.indexOf("from('profiles').update({memory:next})"),
    html.indexOf("chip.appendChild(del)", html.indexOf("from('profiles').update({memory:next})")));
  assert.match(site, /\.update\(\{memory:next\}\)\.eq\('id',session\.user\.id\)\.select\('id,memory'\)/);
  assert.equal((site.match(/profileForgetRow\(ur,session\.user\.id,k\)/g) || []).length, 1);
  assert.doesNotMatch(site, /ur\.data/);
  assert.match(site, /Could not forget that — it is still saved\./);
});
console.log(`${n}/${n} PASS`);
