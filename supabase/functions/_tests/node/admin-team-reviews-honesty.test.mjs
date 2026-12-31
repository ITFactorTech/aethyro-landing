// Admin team/reviews honesty (2026-12-29): thrown/null RPCs must not
// leave stale rows/counters looking current or rows stuck busy;
// pr_url scheme-checked, review id escaped.
// Run: node supabase/functions/_tests/node/admin-team-reviews-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const admin = readFileSync(new URL("app/admin.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("loadTeam: throw+null handled, shape guards, counters reset", () => {
  assert.match(admin, /try \{ \(\{ data, error \} = await sb\.rpc\('get_agent_missions', \{ p_limit: 50 \}\)\); \}/);
  assert.match(admin, /if \(error \|\| !data\) \{\n    const msg = loadErrMsg\(error, 'Failed to load team missions\.'\)/);
  assert.match(admin, /Array\.isArray\(data\.missions\)/);
  assert.match(admin, /Array\.isArray\(data\.by_division\)/);
  assert.match(admin, /\['team-total', 'team-merged', 'team-rejected', 'team-divisions'\]/);
  assert.ok(!admin.includes("const missions = data.missions || [];"));
});
t("loadReviews: throw+null handled, shape guard, counters+truncation reset", () => {
  assert.match(admin, /try \{ \(\{ data, error \} = await sb\.rpc\('get_testimonials', \{ p_status: null \}\)\); \}/);
  assert.match(admin, /if \(error \|\| !data\) \{\n    const msg = loadErrMsg\(error, 'Failed to load reviews\.'\)/);
  assert.match(admin, /Array\.isArray\(data\.rows\)/);
  assert.match(admin, /\['rev-requested', 'rev-submitted', 'rev-approved', 'rev-total'\]/);
  assert.match(admin, /getElementById\('rev-truncated'\)\.style\.display = 'none';\n    return;/);
  assert.ok(!admin.includes("const rows = data.rows || [];"));
});
t("moderateReview: throw = unknown wording + reload, row not stuck", () => {
  assert.match(admin, /catch \(e\) \{ error = e; threw = true; \}/);
  assert.match(admin, /may or may not have applied\. Reloading the list to check/);
  assert.match(admin, /if \(threw\) \{[\s\S]*?loadReviews\(\);\n    return;\n  \}/);
});
t("pr_url https-only, review id escaped", () => {
  assert.match(admin, /typeof m\.pr_url === 'string' && \/\^https:\\\/\\\/\/i\.test\(m\.pr_url\)/);
  assert.ok(!admin.includes("${m.pr_url ?"));
  assert.match(admin, /id="rev-row-\$\{escapeHtml\(revId\(r\)\)\}"/);
  assert.equal((admin.match(/moderateReview\('\$\{escapeHtml\(revId\(r\)\)\}'/g) || []).length, 2);
  assert.ok(!admin.includes("moderateReview('${r.id}'"));
});
console.log(`admin-team-reviews-honesty: ${n}/${n} PASS`);
