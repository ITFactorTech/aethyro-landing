// Team invite consent (2026-12-28): invite = pending only, invitee accepts.
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/team-invite.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };
const { isUuid, parseTeamName, parseInviteEmail, inviteExpiresAt, INVITE_TTL_MS } =
  await import(new URL("supabase/functions/_shared/team-invite.ts", root).href);

await t("validators: types, caps, normalization", () => {
  assert.equal(parseTeamName("  Acme  "), "Acme");
  assert.equal(parseTeamName(""), "My Team");
  assert.equal(parseTeamName(undefined), "My Team");
  assert.equal(parseTeamName(42), null);
  assert.equal(parseTeamName("x".repeat(100)).length, 60);
  assert.equal(parseInviteEmail("  A@B.com "), "a@b.com");
  assert.equal(parseInviteEmail("no-at-sign"), null);
  assert.equal(parseInviteEmail({}), null);
  assert.equal(parseInviteEmail("a@".padEnd(300, "x")), null);
  assert.equal(isUuid("123e4567-e89b-12d3-a456-426614174000"), true);
  assert.equal(isUuid("not-a-uuid"), false);
  assert.equal(isUuid(7), false);
  assert.equal(Date.parse(inviteExpiresAt(0)), INVITE_TTL_MS);
});
await t("invite creates pending only; accept is invitee-claimed", () => {
  const src = read("supabase/functions/team-manage/index.ts");
  assert.match(src, /from\("team_invites"\)\.insert\(/);
  // No direct join in invite: the only profiles.team_id write to a target
  // other than self must be gone; accept writes own row, teamless-guarded.
  assert.doesNotMatch(src, /update\(\{ team_id: me\.team_id \}\)\.eq\("id", targetId\)/);
  assert.match(src, /\.eq\("invitee_user_id", user\.id\)\.eq\("status", "pending"\)/);
  assert.match(src, /\.update\(\{ team_id: claimed\[0\]\.team_id \}\)\.eq\("id", user\.id\)\.is\("team_id", null\)/);
  assert.match(src, /pending_invites/);
});
await t("migration: pending table, service-only, one pending per pair", () => {
  const sql = read("supabase/migrations/20261228000005_team_invites.sql");
  assert.match(sql, /CREATE TABLE public\.team_invites/);
  assert.match(sql, /WHERE status = 'pending'/);
  assert.match(sql, /ENABLE ROW LEVEL SECURITY/);
  assert.match(sql, /REVOKE ALL ON public\.team_invites FROM PUBLIC, anon, authenticated/);
});
await t("dashboard: accept/decline UI, escaped team rendering", () => {
  const html = read("app/dashboard.html");
  assert.match(html, /data-accept/);
  assert.match(html, /callTeamManage\(accept \? 'accept' : 'decline'/);
  assert.match(html, /teamEsc\(team\.name\)/);
  assert.match(html, /teamEsc\(label\)/);
  assert.doesNotMatch(html, /'>'\+team\.name\+'<\/div>'/);
});
console.log(`PASS ${n}/${n}`);
