// Tool-events prefix honesty (2026-12-30): the server emits the
// \x01{tool_events}\x01 prefix only when tools actually ran, so a
// client parse failure must disclose tool use instead of swallowing
// it; an empty first chunk must not mark prefixes parsed (which
// would leak the raw prefix JSON into the reply text).
// Run: node supabase/functions/_tests/node/tool-events-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const src = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("empty chunk does not decide prefix state", () => {
  assert.match(src, /raw\+=decoder\.decode\(chunk\.value,\{stream:true\}\);\n(?:.*\n)*?\s*if\(!raw\) continue;/);
  const guard = src.indexOf("if(!raw) continue;");
  assert.ok(guard > 0 && guard < src.indexOf("if(!toolsParsed)"), "guard precedes prefix parsing");
});
t("tool-events parse failure is disclosed, not swallowed", () => {
  assert.doesNotMatch(src, /renderToolCards\(toolsDiv,evts\);\s*\}catch\(e\)\{\}/);
  assert.match(src, /Tools were used for this reply, but their details couldn’t be read\./);
});
t("non-array tool events count as unreadable", () => {
  assert.match(src, /if\(!Array\.isArray\(evts\)\) throw new Error\('tool events not an array'\);/);
});
t("raw prefix is still stripped on failure", () => {
  assert.match(src, /toolsDiv\.appendChild\(toolWarn\);\s*\}\s*\n\s*raw=raw\.slice\(endMark\+1\);/);
});
console.log(`${n}/${n} PASS`);
