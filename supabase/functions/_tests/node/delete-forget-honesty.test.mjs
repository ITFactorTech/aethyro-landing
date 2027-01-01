// Delete/forget honesty (2026-12-30): document remove, profile-fact
// forget, and memory-entry delete in chat.html confirm a returned row
// before removing UI (0-row RLS/gone is not success, esp. for forget),
// and thrown writes restore controls with unknown-outcome wording.
// Run: node supabase/functions/_tests/node/delete-forget-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const page = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("single-item deletes/forget confirm a returned row", () => {
  assert.match(page, /from\('user_documents'\)\.delete\(\)\.eq\('id',doc\.id\)\.select\('id'\)/);
  assert.match(page, /from\('profiles'\)\.update\(\{memory:next\}\)\.eq\('id',session\.user\.id\)\.select\('id,memory'\)/);
  assert.match(page, /from\('memory_embeddings'\)\.delete\(\)\.eq\('id',mem\.id\)\.select\('id'\)/);
  assert.match(page, /!documentDeleteRow\(res,doc\.id\)/);
  assert.match(page, /!profileForgetRow\(ur,session\.user\.id,k\)/);
  assert.match(page, /!memoryEntryDeleteRow\(dr,mem\.id\)/); // 0136: row-shape guard
});

t("0-row keeps item with still-saved wording, control restored", () => {
  assert.match(page, /Delete failed — that document is still in your knowledge base\./);
  assert.match(page, /Could not forget that — it is still saved\./);
  assert.match(page, /Could not delete that memory — it is still saved\./);
  // doc button restored on both failure paths (error/0-row and thrown)
  assert.equal((page.match(/delBtn\.disabled=false; delBtn\.textContent='Remove'; return;/g) || []).length, 2);
});

t("thrown write: unknown wording distinct from refused, no stuck UI", () => {
  assert.match(page, /Could not confirm whether that document was removed/);
  assert.match(page, /Could not confirm whether that was forgotten/);
  assert.match(page, /Could not confirm whether that memory was deleted/);
  assert.match(page, /Could not confirm whether your memories were deleted/);
  // clear-all error branch may claim still-saved; thrown branch may not
  assert.equal((page.match(/Could not delete your memories — they are still saved\./g) || []).length, 1);
});
console.log(`${n}/${n} PASS`);
