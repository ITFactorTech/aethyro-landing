// Admin stats shape honesty (2026-12-31 q30 0506): a malformed
// get_admin_stats payload (non-object, null/missing sub-objects,
// non-array top_users, null row) discloses '—'/unexpected-shape in
// renderSection instead of throwing before the loading screen hides.
// Run: node supabase/functions/_tests/node/admin-stats-shape-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const admin = readFileSync(new URL("app/admin.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("normalization present; unguarded top_users fallback gone", () => {
  assert.ok(!admin.includes("s.top_users || []"), "gone: s.top_users || []");
  assert.ok(admin.includes("Array.isArray(s.top_users) ? s.top_users : null"));
  assert.ok(admin.includes("Top users came back in an unexpected shape"));
  for (const k of ["users", "messages", "credits", "drip"])
    assert.ok(admin.includes(`${k}: asObj(s.${k})`), `asObj ${k}`);
});

t("renderSection re-executed: valid identical, malformed discloses", () => {
  const grab = name => {
    const m = admin.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n\\}`));
    assert.ok(m, `${name} present`);
    return m[0];
  };
  const els = {};
  const document = { getElementById: id =>
    (els[id] ??= { textContent: "", innerHTML: "", style: {} }) };
  const drawSparkline = () => {};
  const renderSection = eval(`(() => {
    ${["fmtCount", "fmtSigned", "fmtCountPlus", "fmtRevenue", "fmtAvg",
       "escapeHtml", "dailyCounts", "renderSection"].map(grab).join("\n")}
    return renderSection; })()`);

  const valid = {
    users: { total: 12, last_7d: 3, last_30d: 9, active_7d: 5, paid: 2 },
    messages: { total: 100, last_7d: 20, avg_per_user: 8.3 },
    conversations: 40,
    credits: { consumed: 500, issued: 800, net: 300 },
    drip: { welcome: 10, engagement: 4, reengagement: 1 },
    revenue: 14, signups_by_day: [], messages_by_day: [],
    top_users: [{ email: "a@b.c", joined: "2026-01-01", messages: 7,
                  consumed: 50, balance: -5 }],
  };
  renderSection("all", valid);
  assert.equal(els["kpi-users"].textContent, "12");
  assert.equal(els["kpi-revenue"].textContent, "$14");
  assert.equal(els["kpi-avg-msgs"].textContent, "8.3");
  assert.ok(els["users-tbody"].innerHTML.includes("a@b.c"));
  assert.ok(els["users-tbody"].innerHTML.includes("-5"));

  for (const bad of [{}, null, undefined, "x", 42, [],
    { users: null, messages: null, credits: null, drip: null },
    { users: [], messages: "m", credits: 1, drip: true }]) {
    renderSection("all", bad); // must not throw
    assert.equal(els["kpi-users"].textContent, "—", `kpi-users dash for ${String(bad)}`);
    assert.equal(els["cr-revenue"].textContent, "—");
    assert.ok(els["users-tbody"].innerHTML.includes("unexpected shape"),
      `top_users shape disclosed for ${String(bad)}`);
  }

  for (const badTop of [{}, "ab", 7]) {
    renderSection("all", { ...valid, top_users: badTop });
    assert.ok(els["users-tbody"].innerHTML.includes("unexpected shape"));
    assert.ok(!els["users-tbody"].innerHTML.includes("No credit activity"));
  }
  renderSection("all", { ...valid, top_users: [] });
  assert.ok(els["users-tbody"].innerHTML.includes("No credit activity yet."));

  renderSection("all", { ...valid, top_users: [null, valid.top_users[0]] });
  const html = els["users-tbody"].innerHTML;
  assert.ok(html.includes("a@b.c"), "valid row still renders after null row");
  assert.equal((html.match(/<tr>/g) || []).length, 2, "null row kept, not dropped");
  assert.ok(html.includes("—"), "null row discloses dashes");
});

console.log(`admin-stats-shape-honesty: ${n}/${n} PASS`);
