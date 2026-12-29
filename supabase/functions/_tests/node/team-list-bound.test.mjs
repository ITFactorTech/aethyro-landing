// Team list bound (2026-12-29): members/invites capped cap+1 with
// truncation reported; invite reads fail loud, never silent-empty.
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/team-list-bound.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };
const { boundedList, TEAM_LIST_MEMBERS_MAX, TEAM_LIST_INVITES_MAX } =
  await import(new URL("supabase/functions/_shared/team-invite.ts", root).href);

await t("boundedList: under/at cap untruncated, cap+1 truncated", () => {
  assert.equal(TEAM_LIST_MEMBERS_MAX, 200);
  assert.equal(TEAM_LIST_INVITES_MAX, 50);
  assert.deepEqual(boundedList(null, 2), { rows: [], truncated: false });
  assert.deepEqual(boundedList([1, 2], 2), { rows: [1, 2], truncated: false });
  assert.deepEqual(boundedList([1, 2, 3], 2), { rows: [1, 2], truncated: true });
});
await t("list queries: ordered, cap+1, errors fail loud", () => {
  const src = read("supabase/functions/team-manage/index.ts");
  assert.match(src, /\.order\("expires_at", \{ ascending: true \}\)\.limit\(TEAM_LIST_INVITES_MAX \+ 1\)/g);
  assert.equal((src.match(/\.limit\(TEAM_LIST_INVITES_MAX \+ 1\)/g) || []).length, 2);
  assert.match(src, /\.order\("id", \{ ascending: true \}\)\.limit\(TEAM_LIST_MEMBERS_MAX \+ 1\)/);
  for (const e of ["invErr", "teamsErr", "pendErr", "memErr"])
    assert.match(src, new RegExp(`if \\(${e}\\) \\{ console\\.error\\("team-manage list:[^"]*", ${e}\\.message\\); return json\\(\\{ error: "internal error" \\}, 500\\); \\}`));
  assert.equal((src.match(/truncated: \{ members:/g) || []).length, 2);
  // No unbounded list select left in the list action.
  assert.doesNotMatch(src, /select\("id, email, full_name"\)\.eq\("team_id", me\.team_id\);/);
});
await t("dashboard: truncated counts not stated as exact", () => {
  const html = read("app/dashboard.html");
  assert.match(html, /data\.truncated && data\.truncated\.pending_invites/);
  assert.match(html, /membersTrunc/);
  assert.match(html, /showing first/);
});
console.log(`PASS ${n}/${n}`);
