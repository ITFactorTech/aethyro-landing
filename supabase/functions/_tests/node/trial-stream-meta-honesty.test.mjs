// Trial stream-meta honesty (2026-12-30 q30): trial-chat always
// appends USAGE_MARK meta and counts the preview before streaming, so
// missing/unparseable meta on the homepage try-box is a truncated
// stream — disclose it instead of showing a partial reply as complete
// or implying previews remain / a retry is free.
// Run: node supabase/functions/_tests/node/trial-stream-meta-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const src = readFileSync(new URL("index.html", root), "utf8");
const server = readFileSync(new URL("supabase/functions/trial-chat/index.ts", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("server contract: meta always appended after try/catch", () => {
  assert.match(server, /USAGE_MARK\}\$\{JSON\.stringify\(\{ remaining, error: errorMessage \}\)\}/);
});
t("meta parse failure is tracked, not swallowed", () => {
  assert.match(src, /var meta = null, metaOk = false;/);
  assert.match(src, /catch\(err\) \{ meta = null; metaOk = false; \}/);
  assert.doesNotMatch(src, /JSON\.parse\(buf\.slice\(markIdx2 \+ 1\)\); \} catch\(err\) \{\}/);
});
t("meta shape validated (null/non-object/bad fields = not ok)", () => {
  assert.match(src, /!meta \|\| typeof meta !== 'object'/);
  assert.match(src, /meta\.remaining === null \|\| Number\.isFinite\(meta\.remaining\)/);
  assert.match(src, /meta\.error === null \|\| typeof meta\.error === 'string'/);
  assert.match(src, /metaOk = true;/);
});
t("partial reply without meta discloses incompleteness", () => {
  assert.match(src, /else if \(!metaOk\) \{\s*\n\s*output\.textContent \+=/);
  assert.match(src, /This reply may be incomplete — the connection ended before Aethyro confirmed it finished/);
});
t("empty reply without meta discloses preview may have counted", () => {
  assert.match(src, /this attempt may have counted toward today's free previews/);
  assert.match(src, /output\.textContent = metaOk\s*\n\s*\? 'Something went wrong — try again in a moment\.'/);
});
t("limit tracking and last-preview CTA only on confirmed meta", () => {
  assert.match(src, /if \(metaOk && meta\.remaining === 0\) track\('trial_limit_reached'/);
  assert.match(src, /showCta\(metaOk && meta\.remaining === 0/);
  assert.doesNotMatch(src, /if \(meta\.remaining === 0\)/);
  assert.match(src, /Sign up for 100 free credits to keep chatting/);
});
t("decoder flushed and final visible text rendered at stream end", () => {
  assert.match(src, /buf \+= decoder\.decode\(\);/);
  assert.match(src, /if \(visFinal\) \{ gotFirstChunk = true; output\.textContent = visFinal; \}/);
});
console.log(`${n}/${n} PASS`);
