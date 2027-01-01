// Routines fork honesty (2026-12-30): a session-check failure never
// reads as confirmed logout, an unconfirmed fork (thrown or null id)
// never navigates/counts as success, and double-click cannot fork twice.
// Run: node supabase/functions/_tests/node/routines-fork-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const page = readFileSync(new URL("routines.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("session: thrown/error is unknown, redirect only on confirmed no-session", () => {
  assert.match(page, /try\{ s = await supabase\.auth\.getSession\(\); \}\s*catch\(e\)\{ s = \{ error: e, data: null \}; \}/);
  assert.match(page, /if\(s\.error\)\{\s*alert\('Could not check whether you are signed in/);
  const errIdx = page.indexOf("if(s.error)");
  const redirIdx = page.indexOf("if(!session){");
  assert.ok(errIdx > -1 && redirIdx > errIdx, "error check precedes logout redirect");
});

t("fork: navigate + gtag only on a returned uuid string", () => {
  assert.match(page, /if\(!r\.data \|\| typeof r\.data !== 'string'\)\{/);
  const guardIdx = page.indexOf("typeof r.data !== 'string'");
  const gtagIdx = page.indexOf("gtag('event','routine_fork'");
  assert.ok(guardIdx > -1 && gtagIdx > guardIdx, "id guard precedes success counting");
});

t("fork: confirmed error vs thrown-unknown wording distinct", () => {
  assert.match(page, /if\(r\.error\)\{ confirmedError = true; throw r\.error; \}/);
  assert.match(page, /confirmedError\s*\? 'Could not fork this routine — nothing was forked, please try again\.'/);
  assert.match(page, /could not confirm whether that fork went through/);
});

t("guard: in-flight double-click no-op, reset on failure, held while leaving", () => {
  assert.match(page, /if\(forkInFlight\) return;/);
  assert.match(page, /if\(!leaving\) forkInFlight = false;/);
  assert.equal((page.match(/leaving = true;/g) || []).length, 2);
});
console.log(`${n}/${n} PASS`);
