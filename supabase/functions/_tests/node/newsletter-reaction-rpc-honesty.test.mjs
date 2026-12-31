// Newsletter reaction RPC count honesty (2026-12-31 q30 0006): the
// add_newsletter_reaction reply confirms a vote only if it is a
// contract-valid count (integer >=1, monotonic vs the known base);
// malformed/non-monotonic/nullish replies roll back as unconfirmed
// instead of displaying garbage as the settled count. Fractional
// initial rows disclose unknown instead of rendering as known.
// Run: node supabase/functions/_tests/node/newsletter-reaction-rpc-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const nl = readFileSync(new URL("app/newsletter.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("validator requires integer >=1, monotonic vs known base", () => {
  const m = nl.match(/function validReactionResult\(data, cur\)\{[\s\S]*?\n  \}/);
  assert.ok(m, "validReactionResult present");
  const valid = new Function(`${m[0]}; return validReactionResult;`)();
  assert.equal(valid(1, null), true);
  assert.equal(valid(5, 4), true);
  assert.equal(valid(9, 4), true); // others reacted meanwhile
  for (const bad of [0, -1, 1.5, NaN, Infinity, "3", null, undefined, {}, []])
    assert.equal(valid(bad, null), false, `rejects ${String(bad)}`);
  assert.equal(valid(4, 4), false); // our vote must add one
  assert.equal(valid(3, 4), false); // counts never decrease
});

t("confirmed gated on validator; old typeof-number acceptance gone", () => {
  assert.match(nl, /if\(r&&!r\.error&&validReactionResult\(r\.data,cur\)\)\{\s*confirmed=true; countEl\.textContent=r\.data;\s*\}/);
  assert.ok(!nl.includes("if(typeof r.data==='number') countEl.textContent=r.data;"));
  assert.ok(!nl.includes("if(!r.error){ confirmed=true;"));
});

t("unconfirmed still rolls back count, mark, and allows retry", () => {
  assert.match(nl, /if\(!confirmed\)\{[\s\S]*?countEl\.textContent=prior;[\s\S]*?btn\.classList\.remove\('reacted'\);[\s\S]*?unmarkReacted\(slug,emoji\);/);
});

t("fractional initial row flips reactKnown false, not a known count", () => {
  assert.match(nl, /Math\.floor\(r\.count\)!==r\.count/);
  assert.match(nl, /reactKnown=false; return;/);
});

console.log(`newsletter-reaction-rpc-honesty: ${n}/${n} PASS`);
