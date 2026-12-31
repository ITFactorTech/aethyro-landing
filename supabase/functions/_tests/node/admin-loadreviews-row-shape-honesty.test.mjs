// Admin loadReviews row-shape honesty (2026-12-31 q30 0706): a
// null/undefined row in get_testimonials data.rows must not throw in
// rows.filter and abort the whole render; valid siblings still render.
// Run: node supabase/functions/_tests/node/admin-loadreviews-row-shape-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const admin = readFileSync(new URL("app/admin.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("normalized rows form present; old unguarded form gone", () => {
  assert.ok(admin.includes(
    "const rows = (Array.isArray(data.rows) ? data.rows : []).filter(r => r && typeof r === 'object');"));
  assert.ok(!admin.includes("const rows = Array.isArray(data.rows) ? data.rows : [];"),
    "old unguarded rows form gone");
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
  assert.ok(els["rev-decided-tbody"].innerHTML.includes("nice"), "valid decided renders");
  assert.ok(els["rev-decided-tbody"].innerHTML.includes("badge-green"), "valid badge identical");

  payload = { rows: [null, undefined, pending, decided, "x", 42], counts, truncated: false };
  await loadReviews(); // must not throw
  assert.ok(els["rev-pending-tbody"].innerHTML.includes("great"), "pending sibling survives malformed rows");
  assert.ok(els["rev-decided-tbody"].innerHTML.includes("nice"), "decided sibling survives malformed rows");
  assert.ok(!els["rev-pending-tbody"].innerHTML.includes(">x<"), "no coerced malformed content");
  n++; console.log(`ok ${n} - loadReviews re-executed: valid identical, malformed rows do not abort render`);
})();

console.log(`admin-loadreviews-row-shape-honesty: ${n}/${n} PASS`);
