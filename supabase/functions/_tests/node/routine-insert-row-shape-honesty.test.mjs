// Routine-insert row-shape honesty (2027-01-01 q30 0236): both
// user_routines inserts (Daily Briefing + routine form) confirmed
// on r.data.id truthiness, so {id:42} or another user's row falsely
// toasted scheduled/created, while a no-error malformed shape took
// the "nothing was scheduled/saved" toast even though the insert
// may have landed — inviting a duplicate credit-spending routine.
// Both now select id,user_id with .single(); only a non-array row
// with a non-empty string id bound to this user confirms.
// Run: node supabase/functions/_tests/node/routine-insert-row-shape-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const html = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

const start = html.indexOf("function routineInsertRow(r, userId){");
const end = html.indexOf("\n  /* Webhook revoke", start);
assert.ok(start > 0 && end > start);
const factory = new Function(html.slice(start, end) +
  "\nreturn {routineInsertRow};");
const { routineInsertRow } = factory();
const row = { id: "r-123", user_id: "u-123" };
const ok = (data) => ({ data, error: null });

t("own row with string id confirms", () =>
  assert.deepEqual(routineInsertRow(ok(row), "u-123"), row));
t("error result never confirms, even with data", () =>
  assert.equal(routineInsertRow({ data: row, error: { message: "x" } }, "u-123"), null));
t("null result/data is unconfirmed, no throw", () => {
  assert.equal(routineInsertRow(null, "u-123"), null);
  assert.equal(routineInsertRow(ok(null), "u-123"), null);
});
t("string/array data is unconfirmed", () => {
  assert.equal(routineInsertRow(ok("r-123"), "u-123"), null);
  assert.equal(routineInsertRow(ok([row]), "u-123"), null);
});
t("missing/non-string/empty id unconfirmed", () => {
  assert.equal(routineInsertRow(ok({ user_id: "u-123" }), "u-123"), null);
  assert.equal(routineInsertRow(ok({ id: 42, user_id: "u-123" }), "u-123"), null);
  assert.equal(routineInsertRow(ok({ id: {}, user_id: "u-123" }), "u-123"), null);
  assert.equal(routineInsertRow(ok({ id: "", user_id: "u-123" }), "u-123"), null);
});
t("another user's row or empty userId unconfirmed", () => {
  assert.equal(routineInsertRow(ok({ id: "r-9", user_id: "u-other" }), "u-123"), null);
  assert.equal(routineInsertRow(ok({ id: "r-9" }), "u-123"), null);
  assert.equal(routineInsertRow(ok(row), ""), null);
  assert.equal(routineInsertRow(ok(row), null), null);
});
t("both insert sites guarded, error vs unknown split kept", () => {
  const briefing = html.slice(html.indexOf("async function openDailyBriefingFlow"),
    html.indexOf("var tryDailyBriefingBtn"));
  const form = html.slice(html.indexOf("$('routineForm').addEventListener"),
    html.indexOf("/* Integrations forms */"));
  for (const site of [briefing, form]) {
    assert.match(site, /\.select\('id,user_id'\)\.single\(\);/);
    assert.equal((site.match(/routineInsertRow\(r, session\.user\.id\)/g) || []).length, 1);
    assert.doesNotMatch(site, /!r\.data\.id/);
    assert.match(site, /if\(r && r\.error\)/);
  }
  assert.match(briefing, /nothing was scheduled, try again/);
  assert.match(briefing, /Briefing schedule unconfirmed — check Routines before retrying/);
  assert.match(form, /nothing was saved, your entries are kept/);
  assert.match(form, /Routine save unconfirmed — check the list below before retrying/);
});
console.log(`${n}/${n} PASS`);
