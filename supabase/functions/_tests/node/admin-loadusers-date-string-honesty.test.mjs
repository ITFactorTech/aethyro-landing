// Admin loadUsers date-string honesty (2026-12-31 q30 0636): non-string
// joined/last_active in get_admin_users renders '—', never a
// String()-coerced "20260101" / "[object Object]" as a settled date.
// Run: node supabase/functions/_tests/node/admin-loadusers-date-string-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const admin = readFileSync(new URL("app/admin.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("string-only joined/last_active present; old loadUsers forms gone", () => {
  assert.equal((admin.match(/escapeHtml\(typeof u\.joined === 'string' && u\.joined \? u\.joined : '—'\)/g) || []).length, 2);
  assert.equal((admin.match(/escapeHtml\(typeof u\.last_active === 'string' && u\.last_active \? u\.last_active : '—'\)/g) || []).length, 1);
  assert.ok(!admin.includes("escapeHtml(u.joined || '—')"), "old joined form gone");
  assert.ok(!admin.includes("escapeHtml(u.last_active || '—')"), "old last_active form gone");
});

const grab = name => {
  const m = admin.match(new RegExp(`(?:async )?function ${name}\\([\\s\\S]*?\\n\\}`));
  assert.ok(m, `${name} present`);
  return m[0];
};
let payload;
const els = {};
const document = { getElementById: id =>
  (els[id] ??= { textContent: "", innerHTML: "", style: {} }) };
const sb = { rpc: async () => ({ data: payload, error: null }) };
const loadUsers = eval(`(() => {
  let userPage = 1, userPages = 1; const userSearch = "";
  ${["fmtCount", "fmtSigned", "escapeHtml", "renderPagination", "loadUsers"].map(grab).join("\n")}
  return loadUsers; })()`);

const valid = { user_id: "u1", email: "a@b.c", joined: "2026-01-01",
  provider: "google", messages: 7, conversations: 2, credits_consumed: 50,
  credits_balance: -5, is_paid: true, last_active: "2026-01-02" };

await (async () => {
  payload = { users: [valid], total: 1, pages: 1 };
  await loadUsers();
  let html = els["users-full-tbody"].innerHTML;
  assert.ok(html.includes("2026-01-01") && html.includes("2026-01-02"), "valid dates identical");
  assert.ok(html.includes("openModal('u1','a@b.c','-5')"), "valid modal args identical");

  for (const bad of [{ joined: 20260101, last_active: 20260102 },
                     { joined: {}, last_active: [] },
                     { joined: true, last_active: true },
                     { joined: "", last_active: "" },
                     { joined: null, last_active: undefined }]) {
    payload = { users: [{ ...valid, ...bad }, valid], total: 2, pages: 1 };
    await loadUsers();
    html = els["users-full-tbody"].innerHTML;
    assert.equal((html.match(/<tr>/g) || []).length, 2, "rows kept");
    assert.ok(html.includes("2026-01-01") && html.includes("2026-01-02"), "valid row still renders");
    assert.ok(html.includes("—"), "malformed discloses dash");
    assert.ok(!html.includes("[object Object]") && !html.includes("20260101")
      && !html.includes("20260102") && !html.includes(">true<"));
  }
  n++; console.log(`ok ${n} - loadUsers re-executed: valid identical, malformed dates dash`);
})();

console.log(`admin-loadusers-date-string-honesty: ${n}/${n} PASS`);
