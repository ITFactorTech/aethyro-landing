// Newsletter open-issue row honesty (2026-12-30 q30): openIssue
// trusted issueR.data if merely truthy, so a non-string body threw in
// readTime, a missing title rendered "undefined", an invalid date
// printed "Invalid Date", a truthy non-boolean is_premium mislabeled
// free vs subscriber, and a body-less row rendered as an empty issue.
// Validate the visible row before render; data===null alone keeps the
// premium-gate/not-found path.
// Run: node supabase/functions/_tests/node/newsletter-open-issue-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const src = readFileSync(new URL("app/newsletter.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("open-issue validator checks title/body/premium/date shape", () => {
  assert.match(src, /function validOpenIssue\(data\)\{/);
  assert.match(src, /typeof data\.title==='string' && data\.title!==''/);
  assert.match(src, /typeof data\.body==='string' && data\.body!==''/);
  assert.match(src, /typeof data\.is_premium==='boolean'/);
  assert.match(src, /typeof data\.published_at==='string' && !isNaN\(Date\.parse\(data\.published_at\)\)/);
});
t("malformed non-null row is could-not-load, gated before render", () => {
  assert.match(src, /if\(!issueR\|\|issueR\.error\|\|\(issueR\.data!==null&&!validOpenIssue\(issueR\.data\)\)\)\{/);
  assert.ok(src.indexOf("!validOpenIssue(issueR.data)") < src.indexOf("readTime(data.body)"));
  assert.ok(src.indexOf("!validOpenIssue(issueR.data)") < src.indexOf("renderMd(data.body)"));
  assert.ok(src.indexOf("!validOpenIssue(issueR.data)") < src.indexOf("when(data.published_at)"));
});
t("null data alone keeps premium-gate/not-found path", () => {
  assert.match(src, /if\(data\)\{/);
  assert.match(src, /premium gate — issue exists in index but body not visible/);
  assert.match(src, /Issue not found\./);
});
t("nullish reactR is unknown counts, not a throw", () => {
  assert.match(src, /var reactKnown=!!reactR&&!reactR\.error&&Array\.isArray\(reactR\.data\);/);
  assert.doesNotMatch(src, /var reactKnown=!reactR\.error/);
});
t("residual stated: slug/body completeness unverifiable client-side", () => {
  assert.match(src, /cannot\n\s+verify this row is the requested slug/);
});
console.log(`newsletter-open-issue-honesty: ${n}/${n} PASS`);
