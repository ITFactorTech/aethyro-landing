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
  assert.match(admin, /catch \(e\) \{ error = e; \}\n\n  if \(error \|\| !data\) \{\n    const msg = loadErrMsg\(error, 'Failed to load users\.'\)/);
  assert.match(admin, /\$\{escapeHtml\(msg\)\}/);
  // Top-users and loadUsers use the stricter string-only form for
  // email/joined/last_active (0536/0606/0636 arms); no old forms left.
  assert.equal((admin.match(/escapeHtml\(u\.email \|\| '—'\)/g) || []).length, 0);
  assert.equal((admin.match(/escapeHtml\(typeof u\.email === 'string' && u\.email \? u\.email : '—'\)/g) || []).length, 2);
  assert.equal((admin.match(/escapeHtml\(u\.joined \|\| '—'\)/g) || []).length, 0);
  assert.equal((admin.match(/escapeHtml\(typeof u\.joined === 'string' && u\.joined \? u\.joined : '—'\)/g) || []).length, 2);
  assert.equal((admin.match(/escapeHtml\(u\.last_active \|\| '—'\)/g) || []).length, 0);
  assert.equal((admin.match(/escapeHtml\(typeof u\.last_active === 'string' && u\.last_active \? u\.last_active : '—'\)/g) || []).length, 1);
  assert.ok(!admin.includes("${u.email || '—'}"));
  assert.ok(!admin.includes("${error.message}</td>"));
});
console.log(`admin-rpc-honesty: ${n}/${n} PASS`);
