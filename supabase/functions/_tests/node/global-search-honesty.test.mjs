// Global search honesty (2026-12-30): a failed search source (HTTP or
// network failure, or the server's degraded:true when the embedding
// provider / match RPC is down) must never render as "No matches" or
// as a complete result set.
// Run: node supabase/functions/_tests/node/global-search-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const src = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

const seg = src.slice(src.indexOf("async function runGlobalSearch"), src.indexOf("$('searchForm')"));

t("no catch-to-empty collapse on search fetches", () => {
  assert.doesNotMatch(seg, /catch\(function\(\)\{return \{results:\[\]\};\}\)/);
  assert.doesNotMatch(seg, /\.then\(function\(r\)\{return r\.json\(\);\}\)/);
});
t("source ok only on r.ok, array results, not degraded", () => {
  assert.match(seg, /if\(!r\.ok\|\|!d\|\|!Array\.isArray\(d\.results\)\|\|d\.degraded===true\) return null;/);
});
t("both sources failed says unavailable, before No matches", () => {
  const both = seg.indexOf("if(failedSources===2)");
  const none = seg.indexOf('No matches</div>');
  assert.ok(both > 0 && none > both);
  assert.match(seg, /Search unavailable right now — your history was not searched/);
});
t("one source failed + empty survivor is partial, not No matches", () => {
  assert.match(seg, /if\(!merged\.length&&failedSources===1\)/);
  assert.match(seg, /Part of your history could not be searched/);
});
t("one source failed + results renders partial-results warning", () => {
  assert.match(seg, /Partial results — part of your history could not be searched/);
});
t("genuine empty search still says No matches", () => {
  assert.match(seg, /Nothing in your history seems related to that/);
});
console.log(`${n}/${n} PASS`);
