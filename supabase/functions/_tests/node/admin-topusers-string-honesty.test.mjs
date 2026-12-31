// Admin top-users string honesty (2026-12-31 q30 0606): non-string
// email/joined in get_admin_stats top_users renders '—', never a
// String()-coerced "42" / "[object Object]" as a settled value.
// Run: node supabase/functions/_tests/node/admin-topusers-string-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const admin = readFileSync(new URL("app/admin.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("string-only email/joined present; old top-users forms gone", () => {
  assert.ok(admin.includes("escapeHtml(typeof u.email === 'string' && u.email ? u.email : '—')"));
  assert.ok(admin.includes("escapeHtml(typeof u.joined === 'string' && u.joined ? u.joined : '—')"));
  assert.ok(!admin.includes("escapeHtml(u.email || '—')"), "old email form gone");
});

t("renderSection re-executed: valid identical, malformed dashes", () => {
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
  const base = { users: {}, messages: {}, credits: {}, drip: {},
    signups_by_day: [], messages_by_day: [] };
  const row = { email: "a@b.c", joined: "2026-01-01", messages: 7,
                consumed: 50, balance: -5 };
  renderSection("overview", { ...base, top_users: [row] });
  let html = els["users-tbody"].innerHTML;
  assert.ok(html.includes("a@b.c") && html.includes("2026-01-01") && html.includes("-5"));

  for (const bad of [{ email: 42, joined: 20260101 }, { email: {}, joined: [] },
                     { email: true, joined: false }, { email: "", joined: "" },
                     { email: null, joined: undefined }]) {
    renderSection("overview", { ...base, top_users: [{ ...row, ...bad }, row] });
    html = els["users-tbody"].innerHTML;
    assert.equal((html.match(/<tr>/g) || []).length, 2, "rows kept");
    assert.ok(html.includes("a@b.c"), "valid row still renders");
    assert.ok(html.includes("—"), "malformed discloses dash");
    assert.ok(!html.includes("[object Object]") && !html.includes(">42<")
      && !html.includes("20260101") && !html.includes(">true<"));
  }
});
console.log(`admin-topusers-string-honesty: ${n}/${n} PASS`);
