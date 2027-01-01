// Routine-controls honesty (2026-12-30): publish/enable/email/chain/
// delete in chat.html confirm a returned row before claiming success,
// and a thrown write reverts UI with unknown-outcome wording instead
// of stranding buttons or optimistic paint.
// Run: node supabase/functions/_tests/node/routine-controls-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const page = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("all five routine writes confirm a returned row", () => {
  for (const col of ["is_public:next", "enabled:next", "email_on_result:next", "next_routine_id:newTarget"]) {
    assert.match(page, new RegExp(`update\\(\\{${col.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\}\\)\\.eq\\('id',rt\\.id\\)\\.select\\('id'\\)`));
  }
  assert.match(page, /from\('user_routines'\)\.delete\(\)\.eq\('id',rt\.id\)\.select\('id'\)/);
  // no unconfirmed routine write remains
  assert.doesNotMatch(page, /from\('user_routines'\)\.(update|delete)\([^)]*\)(\.eq\('id',rt\.id\))?;/);
});

t("0-row write is refused/unchanged, never success", () => {
  // scoped to routine controls: later arms reuse the same guard shape
  const routineSlice = page.slice(page.indexOf("update({is_public:next})"), page.indexOf("from('user_routines').delete()"));
  assert.equal((routineSlice.match(/!routineWriteRow\(ur,rt\.id\)/g) || []).length, 4);
  assert.match(page, /if\(!routineWriteRow\(dr,rt\.id\)\)\{ delBtn\.disabled=false;/);
  const guardIdx = page.indexOf("update({enabled:next})");
  const revertIdx = page.indexOf("rt.enabled=prev; paint(prev)", guardIdx);
  assert.ok(revertIdx > guardIdx, "toggle reverts paint on failure");
});

t("thrown write: unknown wording distinct, UI reset, busy cleared", () => {
  assert.match(page, /Could not confirm whether that routine is now/);
  assert.match(page, /Could not confirm whether that routine was deleted/);
  assert.match(page, /Could not confirm whether the chain changed/);
  assert.equal((page.match(/Could not confirm that change — reopen this panel/g) || []).length, 2);
  // togBusy cleared after try/catch, before outcome branches
  const busyIdx = page.indexOf("togBusy=false;", page.indexOf("update({enabled:next})"));
  const thrownIdx = page.indexOf("if(thrown)", busyIdx);
  assert.ok(busyIdx > -1 && thrownIdx > busyIdx, "busy cleared before branching");
});
console.log(`${n}/${n} PASS`);
