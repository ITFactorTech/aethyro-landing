// Admin loadUsers row shape honesty (2026-12-31 q30 0536): a malformed
// row in get_admin_users (null/non-object, non-string email/user_id)
// renders in place with dashes instead of throwing in users.map or
// interpolating "[object Object]" into the +Credits modal args.
// Run: node supabase/functions/_tests/node/admin-loadusers-row-shape-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const admin = readFileSync(new URL("app/admin.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("row normalization + string-only modal args present", () => {
  assert.ok(admin.includes("users.map((rawU, i) => {"));
  assert.ok(admin.includes("const u = (rawU && typeof rawU === 'object' && !Array.isArray(rawU)) ? rawU : {};"));
  assert.ok(admin.includes("const eid = typeof u.user_id === 'string' ? u.user_id : '';"));
  assert.ok(admin.includes("const email = (typeof u.email === 'string' ? u.email : '')"));
  assert.ok(!admin.includes("const eid = u.user_id || '';"), "unguarded eid gone");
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
  assert.ok(html.includes("a@b.c") && html.includes("google") && html.includes("Paid"));
  assert.ok(html.includes("openModal('u1','a@b.c','-5')"), "valid modal args identical");
  assert.equal(els["user-count-label"].textContent, "1 user total");

  for (const rows of [[null, valid], [undefined, "x", 42, [], valid]]) {
    payload = { users: rows, total: rows.length, pages: 1 };
    await loadUsers(); // must not throw
    html = els["users-full-tbody"].innerHTML;
    assert.equal((html.match(/<tr>/g) || []).length, rows.length, "rows kept, not dropped");
    assert.ok(html.includes("a@b.c"), "valid row still renders");
    assert.ok(html.includes("—"), "malformed rows disclose dashes");
    assert.ok(!html.includes("[object Object]"));
  }
  // Numbering preserved: valid row is last, numbered by position.
  assert.ok(html.includes(">5</td>"), "rowNum by position, not renumbered");

  payload = { users: [{ ...valid, email: 42, user_id: {} }], total: 1, pages: 1 };
  await loadUsers(); // must not throw on .replace
  html = els["users-full-tbody"].innerHTML;
  assert.ok(html.includes("openModal('','','-5')"), "malformed id/email -> unknown, not coerced");
  assert.ok(!html.includes("42") && !html.includes("[object Object]"));
  n++; console.log(`ok ${n} - loadUsers re-executed: valid identical, malformed rows disclose`);
})();

console.log(`admin-loadusers-row-shape-honesty: ${n}/${n} PASS`);
