// Disconnect honesty (2026-12-30): GitHub/Notion disconnect requires
// the server's disconnected:true confirmation before claiming success,
// guards raw error values, and a thrown fetch reads as unconfirmed
// with a status refresh (the delete may have landed).
// Run: node supabase/functions/_tests/node/disconnect-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const src = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

for (const [id, label, next] of [
  ["ghDisconnect", "GitHub", "$('ntConnectForm')"],
  ["ntDisconnect", "Notion", "var taskPollTimer"],
]) {
  const seg = src.slice(src.indexOf(`$('${id}')`), src.indexOf(next, src.indexOf(`$('${id}')`)));
  t(`${label} disconnect parses body and requires disconnected===true`, () => {
    assert.match(seg, /var d=await r\.json\(\)\.catch\(function\(\)\{ return null; \}\);/);
    const guard = seg.indexOf("if(!d||d.disconnected!==true)");
    const ok = seg.indexOf(`showToast('${label} disconnected','ok')`);
    assert.ok(guard > 0 && ok > guard);
  });
  t(`${label} disconnect guards error type, no bare Error toast`, () => {
    assert.match(seg, /typeof d\.error==='string'/);
    assert.doesNotMatch(seg, /showToast\('Error','err'\)/);
    assert.doesNotMatch(seg, /d\.error\|\|'Disconnect failed'/);
  });
  t(`${label} thrown disconnect is unconfirmed and refreshes status`, () => {
    assert.match(seg, new RegExp(`catch\\(e\\)\\{ showToast\\('${label} disconnect unconfirmed`));
    assert.match(seg, /loadIntegrations\(\); \}/);
  });
}
console.log(`${n}/${n} PASS`);
