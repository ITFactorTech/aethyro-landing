// Team membership CAS (2026-12-28): create/remove/leave must not
// overwrite or clear a membership that changed after the check.
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/team-cas.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };
const src = read("supabase/functions/team-manage/index.ts");

await t("create: CAS on team_id IS NULL, orphan team deleted on loss", () => {
  assert.match(src, /\.from\("profiles"\)\.update\(\{ team_id: team\.id \}\)\.eq\("id", user\.id\)\s*\.is\("team_id", null\)\.select\("id"\)/s);
  assert.match(src, /const \{ error: delErr \} = await supabase\.from\("teams"\)\.delete\(\)\.eq\("id", team\.id\);/);
  assert.match(src, /profErr \? 500 : 409/);
});
await t("remove: clears only the owner's observed team", () => {
  assert.match(src, /\.update\(\{ team_id: null \}\)\.eq\("id", targetId\)\.eq\("team_id", me\.team_id\)\.select\("id"\)/);
  assert.match(src, /if \(!removed \|\| removed\.length === 0\)\s*return json\(\{ error: "that person isn't on your team" \}, 404\);/s);
});
await t("leave: clears only the team observed at request start", () => {
  assert.match(src, /\.update\(\{ team_id: null \}\)\.eq\("id", user\.id\)\.eq\("team_id", me\.team_id\)\.select\("id"\)/);
  assert.match(src, /if \(!left \|\| left\.length === 0\)\s*return json\(\{ error: "team membership changed — refresh and retry" \}, 409\);/s);
});
await t("no unconditional profile team_id update remains", () => {
  // Every profiles update touching team_id carries a team_id guard
  // (.is null for create/accept, .eq me.team_id for remove/leave).
  const updates = [...src.matchAll(/from\("profiles"\)\s*\.update\(\{ team_id:[^}]*\}\)([^;]*);/gs)];
  assert.equal(updates.length, 4, `expected 4 guarded updates, got ${updates.length}`);
  for (const [, tail] of updates)
    assert.ok(/\.is\("team_id", null\)/.test(tail) || /\.eq\("team_id", me\.team_id\)/.test(tail),
      `unguarded update tail: ${tail}`);
});
console.log(`PASS ${n}/${n}`);
