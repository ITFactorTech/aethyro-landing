// Memory forget/load honesty (2026-12-29): a failed clear-all or
// fact-delete must never look forgotten (Supabase error objects are
// not caught by try/catch), and failed facts/sparkline loads must
// not render as empty.
// Run: node supabase/functions/_tests/node/memory-forget-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const src = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };
const slice = (a, b) => src.slice(src.indexOf(a), src.indexOf(b, src.indexOf(a)));
const mem = slice("async function loadMemories()", "$('memorySearch')");
const clear = slice("$('clearMemsBtn')", "/* ── Share conversation");

t("sparkline load error is distinct from no activity, label reset each run", () => {
  assert.match(mem, /\$\('memSparkEmpty'\)\.textContent='no memory activity yet';/);
  assert.match(mem, /if\(!gr\|\|gr\.error\|\|!Array\.isArray\(gr\.data\)\)\{ \$\('memSparkEmpty'\)\.textContent="couldn't load memory activity"; return; \}/); // 0106: nullish guard
});
t("facts load error is distinct from nothing learned", () => {
  assert.ok(mem.indexOf("if(!pr||pr.error||factsMalformed){") > 0); // 1536: thrown/malformed also couldn't-load
  assert.ok(mem.indexOf("if(!pr||pr.error||factsMalformed){") < mem.indexOf("} else if(!keys.length){"));
  assert.match(mem, /load what Aethyro has learned/);
});
t("fact delete writes a copy and only removes chip on success", () => {
  const del = mem.slice(mem.indexOf("del.addEventListener('click'"), mem.indexOf("chip.appendChild(del)"));
  assert.match(del, /del\.disabled=true;/);
  assert.ok(del.indexOf("var next=Object.assign({},facts); delete next[k];") < del.indexOf("await supabase"));
  assert.ok(del.indexOf("if(!profileForgetRow(ur,session.user.id,k))") < del.indexOf("delete facts[k]; chip.remove();"));
  assert.match(del, /Could not forget that — it is still saved\./);
});
t("clear-all checks delete error before zeroing count or reloading", () => {
  assert.ok(clear.indexOf("var dr=await supabase.from('memory_embeddings').delete()") > 0);
  assert.ok(clear.indexOf("if(dr.error)") < clear.indexOf("$('statMems').textContent='0';"));
  assert.ok(clear.indexOf("if(dr.error)") < clear.indexOf("loadMemories();"));
  assert.match(clear, /Could not delete your memories — they are still saved\./);
});
t("clear-all success toast only after clean delete", () => {
  assert.ok(clear.indexOf("if(dr.error)") < clear.indexOf("All conversation memories deleted"));
});
console.log(`memory-forget-honesty: ${n}/${n} PASS`);
