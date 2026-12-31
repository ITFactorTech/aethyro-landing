// Admin loadUsers count honesty (2026-12-31 q30 0406): total/pages
// from get_admin_users render only as strict integers (total >= 0,
// pages >= 1, no Number() coercion/clamp); malformed payloads hit the
// unexpected-shape disclosure instead of a settled "N users total".
// Run: node supabase/functions/_tests/node/admin-loadusers-count-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const admin = readFileSync(new URL("app/admin.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("no coercion/clamp remains; strict guard and direct assignment present", () => {
  for (const gone of ["Number(data.total)", "Number(data.pages)",
    "userPages = Math.max(1,", "Number.isFinite(Number(data."])
    assert.ok(!admin.includes(gone), `gone: ${gone}`);
  for (const kept of [
    "!(typeof data.total === 'number' && Number.isInteger(data.total) && data.total >= 0)",
    "!(typeof data.pages === 'number' && Number.isInteger(data.pages) && data.pages >= 1)",
    "userPages = data.pages;",
    "const total = data.total;",
    "Users came back in an unexpected shape"])
    assert.ok(admin.includes(kept), `kept: ${kept}`);
});

t("guard predicate re-executed over payloads", () => {
  const m = admin.match(/if \(!Array\.isArray\(data\.users\) \|\|([\s\S]*?)\) \{\n    tbody\.innerHTML = '<tr><td colspan="11"[^']*unexpected shape/);
  assert.ok(m, "guard extracted");
  const malformed = eval(`(data) => !Array.isArray(data.users) ||${m[1]}`);
  for (const ok of [{ users: [], total: 0, pages: 1 },
    { users: [{}], total: 1, pages: 1 }, { users: [], total: 25, pages: 1 },
    { users: [], total: 26, pages: 2 }, { users: [], total: 1000000, pages: 40000 }])
    assert.equal(malformed(ok), false, `valid ${JSON.stringify(ok)}`);
  const badTotals = ["5", "", true, false, [], {}, null, undefined, NaN,
    Infinity, -Infinity, -1, 2.5];
  for (const total of badTotals)
    assert.equal(malformed({ users: [], total, pages: 1 }), true,
      `bad total ${String(total)}`);
  const badPages = ["2", "", true, [], {}, null, undefined, NaN,
    Infinity, 0, -1, 1.5];
  for (const pages of badPages)
    assert.equal(malformed({ users: [], total: 5, pages }), true,
      `bad pages ${String(pages)}`);
  for (const users of [null, undefined, {}, "x", 5])
    assert.equal(malformed({ users, total: 5, pages: 1 }), true,
      `bad users ${String(users)}`);
});

console.log(`admin-loadusers-count-honesty: ${n}/${n} PASS`);
