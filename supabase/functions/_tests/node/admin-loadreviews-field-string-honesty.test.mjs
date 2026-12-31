// Admin loadReviews field string-honesty (2026-12-31 q30 0736):
// non-string id/date/email/content/display_name must render as
// unknown ('—'/'anonymous'), never String()-coerced fake text, and a
// pending row without a real string id gets no moderation buttons.
// Run: node supabase/functions/_tests/node/admin-loadreviews-field-string-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const admin = readFileSync(new URL("app/admin.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("string-field helpers present; old unguarded forms gone", () => {
  assert.ok(admin.includes("const revStr = v => (typeof v === 'string' && v) ? v : '—';"));
  assert.ok(admin.includes("const revId = r => (typeof r.id === 'string' && r.id) ? r.id : '';"));
  for (const old of ["escapeHtml(r.id)", "escapeHtml(r.email)", "escapeHtml(r.content)",
                     "escapeHtml(r.submitted_at || r.requested_at)",
                     "escapeHtml(r.display_name || 'anonymous')"]) {
    assert.ok(!admin.includes(old), `old unguarded form gone: ${old}`);
  }
});

const grab = name => {
  const m = admin.match(new RegExp(`(?:async )?function ${name}\\([\\s\\S]*?\\n\\}`));
  assert.ok(m, `${name} present`);
  return m[0];
};
const badge = admin.match(/const REVIEW_STATUS_BADGE = \{[\s\S]*?\n\};/);
assert.ok(badge, "REVIEW_STATUS_BADGE present");
let payload;
const els = {};
const document = { getElementById: id =>
  (els[id] ??= { textContent: "", innerHTML: "", style: {} }) };
const sb = { rpc: async () => ({ data: payload, error: null }) };
const loadReviews = eval(`(() => {
  ${badge[0]}
  ${["fmtCount", "escapeHtml", "loadReviews"].map(grab).join("\n")}
  return loadReviews; })()`);

const pending = { id: "r1", status: "submitted", submitted_at: "2026-01-01",
  email: "a@b.c", content: "great", consent: true, display_name: "Al" };
const decided = { id: "r2", status: "approved", submitted_at: "2026-01-02",
  email: "d@e.f", content: "nice", consent: false, display_name: "Bo" };
const counts = { requested: 2, submitted: 1, approved: 1, total: 2 };

await (async () => {
  payload = { rows: [pending, decided], counts, truncated: false };
  await loadReviews();
  assert.ok(els["rev-pending-tbody"].innerHTML.includes("great"), "valid pending renders");
  assert.ok(els["rev-pending-tbody"].innerHTML.includes("moderateReview('r1', true)"),
    "valid moderate args identical");
  assert.ok(els["rev-pending-tbody"].innerHTML.includes('id="rev-row-r1"'), "valid row id identical");
  assert.ok(els["rev-decided-tbody"].innerHTML.includes("nice"), "valid decided renders");
  assert.ok(els["rev-decided-tbody"].innerHTML.includes("badge-green"), "valid badge identical");

  const badPending = { id: {}, status: "submitted", submitted_at: 42,
    requested_at: "2026-01-03", email: 42, content: {}, consent: true, display_name: true };
  const badDecided = { id: 7, status: "approved", submitted_at: null,
    requested_at: {}, email: true, content: 42, consent: true, display_name: {} };
  payload = { rows: [badPending, badDecided], counts, truncated: false };
  await loadReviews();
  const p = els["rev-pending-tbody"].innerHTML;
  const d = els["rev-decided-tbody"].innerHTML;
  assert.ok(p.includes("2026-01-03"), "non-string submitted_at falls back to requested date");
  assert.ok(p.includes("—"), "malformed pending shows dash for unknown fields");
  assert.ok(p.includes("anonymous"), "non-string display_name shows anonymous");
  assert.ok(!p.includes("moderateReview("), "no moderation buttons without a real string id");
  assert.ok(!p.includes("[object Object]") && !p.includes(">42<") && !p.includes(">true<"),
    "no coerced fake text in pending");
  assert.ok(d.includes("—") && d.includes("anonymous"), "malformed decided dash/anonymous");
  assert.ok(d.includes("badge-green"), "decided badge kept");
  assert.ok(!d.includes("[object Object]") && !d.includes(">42<") && !d.includes(">true<"),
    "no coerced fake text in decided");
  n++; console.log(`ok ${n} - loadReviews re-executed: valid identical, malformed fields unknown, no fake-id buttons`);
})();

console.log(`admin-loadreviews-field-string-honesty: ${n}/${n} PASS`);
