// Rename-title honesty (2026-12-30): conversation rename in chat.html
// confirms a returned row before keeping the optimistic title (0-row
// RLS/gone is not success), and a thrown write reverts with
// unknown-outcome wording distinct from refused.
// Run: node supabase/functions/_tests/node/rename-title-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const src = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };
const ren = src.slice(src.indexOf("function startRename(c,el,titleSpan)"),
  src.indexOf("function renderConvList", src.indexOf("function startRename(c,el,titleSpan)")));

t("rename write confirms a returned row, bare update gone", () => {
  assert.match(ren, /from\('conversations'\)\.update\(\{title:newTitle\}\)\.eq\('id',c\.id\)\.select\('id'\)/);
  assert.doesNotMatch(ren, /\.eq\('id',c\.id\);/);
  assert.match(ren, /if\(r\.error\|\|!_rowOk\)\{/); // gate strengthened 2026-12-31 q30 2036: row shape+id validated in _rowOk
});

t("error or 0-row reverts title everywhere, still-saved wording", () => {
  const fail = ren.slice(ren.indexOf("if(r.error||"));
  assert.match(fail, /titleSpan\.textContent=oldTitle;/);
  assert.match(fail, /titleSpan\.title=oldTitle;/);
  assert.match(fail, /c\.title=oldTitle;/);
  assert.match(fail, /if\(currentConvId===c\.id\) \$\('chatTitle'\)\.textContent=oldTitle;/);
  assert.match(fail, /its old title is still saved\. Try again\./);
});

t("thrown write: unknown wording distinct from refused, no stuck paint", () => {
  assert.match(ren, /catch\(e\)\{ r=\{error:e,thrown:true\}; \}/);
  assert.match(ren, /if\(_unconfirmed\) showToast\('Could not confirm whether that conversation was renamed/); // thrown now folds into _unconfirmed with malformed results
  // still-saved claim appears once, only on the refused branch
  assert.equal((ren.match(/still saved/g) || []).length, 1);
});
console.log(`${n}/${n} PASS`);
