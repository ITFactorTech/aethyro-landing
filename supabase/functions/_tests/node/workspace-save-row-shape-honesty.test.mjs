// Workspace-save row-shape honesty (2027-01-01 q30 0206): the
// workspace-context save confirmed on !data/!data.length
// truthiness, so a string/object payload or an array with a
// missing, non-string, or another profile's row falsely set the
// local context, closed the modal, and toasted saved/cleared
// while the stored context could be unchanged. The update filters
// profiles on session.user.id and selects id without .single(),
// so only exactly one returned row with id === user id confirms.
// Run: node supabase/functions/_tests/node/workspace-save-row-shape-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const html = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

const start = html.indexOf("function workspaceSaveRow(r, userId){");
const end = html.indexOf("\n  async function openWorkspaceModal", start);
assert.ok(start > 0 && end > start);
const factory = new Function(html.slice(start, end) +
  "\nreturn {workspaceSaveRow};");
const { workspaceSaveRow } = factory();
const row = { id: "u-123" };
const ok = (data) => ({ data, error: null });

t("single matching row confirms", () =>
  assert.deepEqual(workspaceSaveRow(ok([row]), "u-123"), row));
t("error result never confirms, even with data", () =>
  assert.equal(workspaceSaveRow({ data: [row], error: { message: "x" } }, "u-123"), null));
t("null result/data is unconfirmed, no throw", () => {
  assert.equal(workspaceSaveRow(null, "u-123"), null);
  assert.equal(workspaceSaveRow(ok(null), "u-123"), null);
});
t("string/object data is unconfirmed", () => {
  assert.equal(workspaceSaveRow(ok("u-123"), "u-123"), null);
  assert.equal(workspaceSaveRow(ok({ length: 1 }), "u-123"), null);
  assert.equal(workspaceSaveRow(ok(row), "u-123"), null);
});
t("empty/multi-row array is unconfirmed", () => {
  assert.equal(workspaceSaveRow(ok([]), "u-123"), null);
  assert.equal(workspaceSaveRow(ok([row, row]), "u-123"), null);
});
t("wrong/missing/non-string id or empty userId unconfirmed", () => {
  assert.equal(workspaceSaveRow(ok([{}]), "u-123"), null);
  assert.equal(workspaceSaveRow(ok([{ id: 42 }]), "u-123"), null);
  assert.equal(workspaceSaveRow(ok([{ id: "u-other" }]), "u-123"), null);
  assert.equal(workspaceSaveRow(ok([null]), "u-123"), null);
  assert.equal(workspaceSaveRow(ok([["u-123"]]), "u-123"), null);
  assert.equal(workspaceSaveRow(ok([row]), ""), null);
  assert.equal(workspaceSaveRow(ok([row]), null), null);
});
t("save site guarded, empty-array and unknown paths kept", () => {
  const from = html.indexOf("$('wmSave').addEventListener");
  const site = html.slice(from, html.indexOf("/* ── Referral ── */", from));
  assert.match(site, /\}\)\.eq\('id', session\.user\.id\)\.select\('id'\);/);
  assert.equal((site.match(/workspaceSaveRow\(r, session\.user\.id\)/g) || []).length, 1);
  assert.doesNotMatch(site, /!r\.data\.length/);
  assert.match(site, /Array\.isArray\(r\.data\) && r\.data\.length===0/);
  assert.match(site, /your profile row was not found, so nothing was stored/);
  assert.match(site, /Save outcome unknown — reopening Workspace will show what is actually saved/);
});
console.log(`${n}/${n} PASS`);
