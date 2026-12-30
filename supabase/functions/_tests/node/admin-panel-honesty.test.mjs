// Admin panel honesty (2026-12-30 q30): team missions truncation
// disclosed, malformed payloads never render as false-empty, revenue
// and drip counts tri-state (unknown != 0), stale user count cleared.
// Run: node supabase/functions/_tests/node/admin-panel-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const admin = readFileSync(new URL("app/admin.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("loadTeam: truncation disclosed, hidden on error/malformed", () => {
  assert.match(admin, /id="team-truncated"/);
  assert.match(admin, /total !== null && total > missions\.length/);
  assert.match(admin, /Showing the most recent \$\{missions\.length\} of \$\{total\.toLocaleString\(\)\} missions/);
  assert.equal((admin.match(/getElementById\('team-truncated'\)\.style\.display = 'none'/g) || []).length, 2);
  assert.match(admin, /teamTruncEl\.style\.display = 'none';/);
});
t("loadTeam: malformed arrays = unknown, total tri-state", () => {
  assert.match(admin, /!Array\.isArray\(data\.missions\) \|\| !Array\.isArray\(data\.by_division\)/);
  assert.match(admin, /unexpected shape — reload to retry/);
  assert.match(admin, /const total = \(data\.total != null && Number\.isFinite\(Number\(data\.total\)\)\) \? Number\(data\.total\) : null;/);
  assert.ok(!admin.includes("const total = data.total || 0;"));
  assert.ok(!admin.includes("Array.isArray(data.missions) ? data.missions : []"));
});
t("loadUsers: error/malformed clears stale count, no false empty", () => {
  assert.equal((admin.match(/getElementById\('user-count-label'\)\.textContent = '';/g) || []).length, 2);
  assert.match(admin, /!Array\.isArray\(data\.users\)/);
  assert.match(admin, /Users came back in an unexpected shape/);
  assert.ok(!admin.includes("const users = data.users || [];"));
  assert.ok(!admin.includes("userPages = data.pages || 1;"));
  // Valid empty result still renders the honest empty claim.
  assert.match(admin, /No users found\./);
});
t("revenue tri-state in overview and credits, never unknown-as-$0", () => {
  assert.equal((admin.match(/Number\.isFinite\(Number\(s\.revenue\)\)\) \? '\$' \+ Number\(s\.revenue\)\.toFixed\(0\) : '—'/g) || []).length, 2);
  assert.ok(!admin.includes("Number(s.revenue || 0)"));
});
t("drip funnel tri-state, welcome bar full only on real positive count", () => {
  assert.match(admin, /const dripNum = v => \(v != null && Number\.isFinite\(Number\(v\)\)\) \? Number\(v\) : null;/);
  assert.match(admin, /bar-welcome'\)\.style\.width      = \(w !== null && w > 0\) \? '100%' : '0%';/);
  assert.ok(!admin.includes("const w = s.drip.welcome || 0"));
  assert.ok(!admin.includes("Math.max(w, 1)"));
});
t("credits split flex only from finite values, stale cleared", () => {
  assert.match(admin, /issuedN !== null && consumedN !== null && issuedN \+ consumedN > 0/);
  assert.match(admin, /split-issued'\)\.style\.flex   = '0';/);
  assert.ok(!admin.includes("(s.credits.issued || 0) + (s.credits.consumed || 0)"));
});
console.log(`admin-panel-honesty: ${n}/${n} PASS`);
