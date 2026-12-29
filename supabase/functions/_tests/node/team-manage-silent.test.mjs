// team-manage silent errors (2026-12-29): cleanup/hand-back writes
// checked + logged; owner/target lookup errors 500 not 403/404;
// raw DB messages logged, generic error returned.
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/team-manage-silent.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const src = readFileSync(new URL("supabase/functions/team-manage/index.ts", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("create: orphan delete checked + logged", () => {
  assert.match(src, /const \{ error: delErr \} = await supabase\.from\("teams"\)\.delete\(\)\.eq\("id", team\.id\);/);
  assert.match(src, /console\.error\("team-manage create: orphan team delete failed", delErr\.message\);/);
});
t("invite/remove: owner lookup error 500, not 403 conflation", () => {
  assert.match(src, /console\.error\("team-manage invite: team lookup failed", teamErr\.message\); return json\(\{ error: "internal error" \}, 500\);/);
  assert.match(src, /console\.error\("team-manage remove: team lookup failed", teamErr\.message\); return json\(\{ error: "internal error" \}, 500\);/);
  assert.match(src, /"only the team owner can invite" \}, 403/);
  assert.match(src, /"only the team owner can remove members" \}, 403/);
});
t("invite: target lookup + expired clear checked, no misleading 23505", () => {
  assert.match(src, /console\.error\("team-manage invite: target profile lookup failed", targetErr\.message\);/);
  assert.match(src, /const \{ error: expErr \} = await supabase\.from\("team_invites"\)\.delete\(\)/);
  assert.match(src, /console\.error\("team-manage invite: expired invite clear failed", expErr\.message\); return json\(\{ error: "internal error" \}, 500\);/);
});
t("accept: hand-back checked + logged (stuck-accepted visible)", () => {
  assert.match(src, /const \{ error: handErr \} = await supabase\.from\("team_invites"\)/);
  assert.match(src, /console\.error\("team-manage accept: invite hand-back failed \(stuck accepted\)", handErr\.message\);/);
});
t("remove: target lookup error 500, PGRST116 keeps 404", () => {
  assert.match(src, /if \(targetErr && targetErr\.code !== "PGRST116"\) \{ console\.error\("team-manage remove: target profile lookup failed"/);
});
t("no raw DB message returned anywhere", () => {
  assert.doesNotMatch(src, /error: \w+Err\.message/);
  assert.doesNotMatch(src, /error: joinErr \? joinErr\.message/);
  assert.doesNotMatch(src, /error: profErr \? profErr\.message/);
});
console.log(`${n}/${n} PASS`);
