// Admin loadTeam field/row honesty (2026-12-31 q30 0806): non-object
// mission/by_division rows and non-string division/created_at/goal/
// notes/outcome/pr_url must render as unknown ('—'), never throw or
// String()-coerced fake text. Valid payloads render identical.
// Run: node supabase/functions/_tests/node/admin-loadteam-field-row-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const admin = readFileSync(new URL("app/admin.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("row/field guards present; old unguarded forms gone", () => {
  assert.ok(admin.includes("if (typeof d !== 'string' || !d) return '—';"));
  assert.ok(admin.includes("const teamStr = v => (typeof v === 'string' && v) ? v : '—';"));
  assert.ok(admin.includes("const teamRow = r => (r && typeof r === 'object') ? r : {};"));
  for (const old of ["escapeHtml(m.created_at)", "escapeHtml(m.goal)",
                     "<td>${OUTCOME_BADGE[m.outcome] || escapeHtml(m.outcome)}</td>",
                     "/^https:\\/\\//i.test(m.pr_url || '')"]) {
    assert.ok(!admin.includes(old), `old unguarded form gone: ${old}`);
  }
});

const grab = name => {
  const m = admin.match(new RegExp(`(?:async )?function ${name}\\([\\s\\S]*?\\n\\}`));
  assert.ok(m, `${name} present`);
  return m[0];
};
const persona = admin.match(/const DIVISION_PERSONA = \{[\s\S]*?\n\};/);
const badge = admin.match(/const OUTCOME_BADGE = \{[\s\S]*?\n\};/);
assert.ok(persona && badge, "persona/badge present");
let payload;
const els = {};
const document = { getElementById: id =>
  (els[id] ??= { textContent: "", innerHTML: "", style: {} }) };
const sb = { rpc: async () => ({ data: payload, error: null }) };
const loadTeam = eval(`(() => {
  ${persona[0]}
  ${badge[0]}
  ${["fmtCount", "sumCounts", "escapeHtml", "divisionLabel", "loadTeam"].map(grab).join("\n")}
  return loadTeam; })()`);

await (async () => {
  payload = { total: 1,
    by_division: [{ division: "nexus", total: 1, merged: 1, rejected: 0 }],
    missions: [{ created_at: "2026-01-01", division: "nexus", goal: "ship it",
      notes: "note", outcome: "merged", pr_url: "https://github.com/x/y/pull/1" }] };
  await loadTeam();
  const div = els["team-division-tbody"].innerHTML;
  const mis = els["team-missions-tbody"].innerHTML;
  assert.ok(div.includes("Dana") && div.includes("nexus"), "valid persona label identical");
  assert.ok(mis.includes("ship it") && mis.includes("note"), "valid goal/notes render");
  assert.ok(mis.includes("badge-green") && mis.includes("merged"), "valid outcome badge identical");
  assert.ok(mis.includes('href="https://github.com/x/y/pull/1"'), "valid PR link identical");
  assert.equal(els["team-total"].textContent, "1", "valid total counter");
  assert.equal(els["team-merged"].textContent, "1", "valid merged counter");

  payload = { total: 2,
    by_division: [null, { division: {}, total: 1, merged: 1, rejected: 0 }],
    missions: [null, { created_at: 42, division: {}, goal: 42, notes: true,
      outcome: true, pr_url: {} }] };
  await loadTeam(); // must not throw on null rows
  const div2 = els["team-division-tbody"].innerHTML;
  const mis2 = els["team-missions-tbody"].innerHTML;
  assert.ok(div2.includes("—") && mis2.includes("—"), "malformed rows/fields show dash");
  assert.ok(!div2.includes("[object Object]") && !mis2.includes("[object Object]"),
    "no coerced object text");
  assert.ok(!mis2.includes(">42<") && !mis2.includes(">true<"), "no coerced fake text");
  assert.ok(!mis2.includes("PR →"), "no PR link without string pr_url");
  assert.equal(els["team-merged"].textContent, "—", "non-object row makes sum unknown");
  n++; console.log(`ok ${n} - loadTeam re-executed: valid identical, malformed rows/fields unknown, no throw`);
})();

console.log(`admin-loadteam-field-row-honesty: ${n}/${n} PASS`);
