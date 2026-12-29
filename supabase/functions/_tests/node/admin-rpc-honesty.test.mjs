// Admin RPC honesty (2026-12-29): a thrown/null credit adjustment
// must not look simply failed (double-adjust on retry), a transient
// stats refresh must not nuke or silently stale the dashboard, user
// rows render escaped, loadUsers never sticks on "Loading…".
// Run: node supabase/functions/_tests/node/admin-rpc-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const admin = readFileSync(new URL("app/admin.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("submitAdjust: guard, throw=unknown wording, null-safe success", () => {
  assert.match(admin, /if \(btn\.disabled\) return;\n  btn\.disabled = true; btn\.textContent = 'Applying…'/);
  assert.match(admin, /catch \(e\) \{ error = e; threw = true; \}/);
  assert.match(admin, /may or may not have applied\. Check the balance before retrying/);
  assert.match(admin, /data && data\.new_balance != null/);
  assert.ok(!admin.includes("`Done! New balance: ${fmt(data.new_balance)}`;"));
});
t("loadStats: refresh failure keeps dashboard flagged stale; no-cache error screen", () => {
  assert.match(admin, /try \{ \(\{ data, error \} = await sb\.rpc\('get_admin_stats'\)\); \}/);
  assert.match(admin, /if \(error \|\| !data\) \{[\s\S]*?if \(statsCache\) \{[\s\S]*?showing last loaded stats, may be stale[\s\S]*?return;\n    \}/);
});
t("loadUsers/top-users: throw+null handled, fields escaped", () => {
  assert.match(admin, /catch \(e\) \{ error = e; \}\n\n  if \(error \|\| !data\) \{\n    const msg = \(error && error\.message\) \|\| 'Failed to load users\.'/);
  assert.match(admin, /\$\{escapeHtml\(msg\)\}/);
  assert.equal((admin.match(/escapeHtml\(u\.email \|\| '—'\)/g) || []).length, 2);
  assert.equal((admin.match(/escapeHtml\(u\.joined \|\| '—'\)/g) || []).length, 2);
  assert.match(admin, /escapeHtml\(u\.last_active \|\| '—'\)/);
  assert.ok(!admin.includes("${u.email || '—'}"));
  assert.ok(!admin.includes("${error.message}</td>"));
});
console.log(`admin-rpc-honesty: ${n}/${n} PASS`);
