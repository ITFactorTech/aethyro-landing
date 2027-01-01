// Newsletter honesty (2026-12-29): thrown loads never strand the
// skeleton or read as not-found/premium; subscribe distinguishes
// confirmed/already/unknown and restores the button; an unconfirmed
// reaction rolls back count, class, and local mark.
// Run: node supabase/functions/_tests/node/newsletter-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const nl = readFileSync(new URL("app/newsletter.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("loads: thrown list/issue/auth caught, outage != not-found", () => {
  assert.match(nl, /try\{ r=await sb\.rpc\('newsletter_index'\); \}catch\(e\)\{ r=\{error:e\}; \}/);
  assert.match(nl, /if\(r\.error\|\|!validIssueIndex\(r\.data\)\)/);
  assert.match(nl, /catch\(e\)\{ issueR=\{data:null,error:e\}; reactR=\{data:null,error:e\}; \}/);
  assert.match(nl, /if\(!issueR\|\|issueR\.error\|\|\(issueR\.data!==null&&!validOpenIssue\(issueR\.data\)\)\)\{[\s\S]*?Could not load this issue right now/);
  assert.match(nl, /try\{ s=await sb\.auth\.getSession\(\); \}catch\(e\)\{ return; \}/);
  // not-found only reachable after a confirmed index load
  assert.match(nl, /if\(idx\.error\|\|!validIssueIndex\(idx\.data\)\)\{[\s\S]*?Could not load this issue right now/);
  assert.equal((nl.match(/Issue not found/g) || []).length, 1);
});
t("reaction counts: load failure flagged, not zero-claimed", () => {
  assert.match(nl, /var reactKnown=!!reactR&&!reactR\.error&&Array\.isArray\(reactR\.data\);/);
  assert.match(nl, /Reaction counts could not load right now/);
});
t("subscribe: confirmed/already/unknown distinct, button restored", () => {
  assert.match(nl, /catch\(e\)\{ return \{state:'unknown'\}; \}/);
  // re-pinned 2027-01-01 q30 0306 to the shape classifier (same intent)
  assert.match(nl, /if\(err\.code==='23505'\) return ins\.status===409\?'already':'unknown';/);
  assert.match(nl, /return \{state:subscribeResultState\(ins\)\};/);
  assert.match(nl, /already subscribed/);
  assert.match(nl, /could not confirm whether that subscribed/);
  assert.equal((nl.match(/await subscribeHonest\(em\)/g) || []).length, 2);
  assert.ok(!nl.includes("ins.error.code!=='23505'"));
  assert.match(nl, /if\(!res\.ok\)\{ joinBtn\.disabled=false;/);
  assert.match(nl, /if\(!res2\.ok\)\{ j2\.disabled=false;/);
});
t("reaction: unconfirmed vote rolls back count/class/mark", () => {
  assert.match(nl, /function unmarkReacted\(slug, emoji\)/);
  assert.match(nl, /if\(!confirmed\)\{[\s\S]*?countEl\.textContent=prior;[\s\S]*?btn\.classList\.remove\('reacted'\);[\s\S]*?unmarkReacted\(slug,emoji\);/);
  assert.ok(!nl.includes("}catch(e){}\n        btn.dataset.busy='0';"));
});
console.log(`newsletter-honesty: ${n}/${n} PASS`);
