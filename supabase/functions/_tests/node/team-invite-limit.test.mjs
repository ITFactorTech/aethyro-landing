// Team invite rate limit (2026-12-28): 20 attempts/hour/user,
// counted after owner+email validation, before email lookup
// (existence probes count); RPC error fails CLOSED.
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/team-invite-limit.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  TEAM_INVITE_MAX_ATTEMPTS_PER_HOUR,
  TEAM_INVITE_RATE_LIMIT_KEY_TYPE,
  teamInviteOverLimit,
  teamInviteWindowStart,
} from "../../_shared/team-invite-limit.ts";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };

await t("cap is 20/hour; over only above cap", () => {
  assert.equal(TEAM_INVITE_MAX_ATTEMPTS_PER_HOUR, 20);
  assert.equal(TEAM_INVITE_RATE_LIMIT_KEY_TYPE, "team_invite");
  for (const c of [0, 1, 19, 20]) assert.equal(teamInviteOverLimit(c), false, String(c));
  for (const c of [21, 100, 100000]) assert.equal(teamInviteOverLimit(c), true, String(c));
  // Junk counts are not "over" (caller fails closed on RPC error).
  for (const c of [null, undefined, NaN, Infinity, "21", {}, []])
    assert.equal(teamInviteOverLimit(c), false, JSON.stringify(c));
});
await t("window is the fixed UTC hour containing now", () => {
  assert.equal(teamInviteWindowStart(Date.parse("2026-12-28T23:06:48.123Z")),
    "2026-12-28T23:00:00.000Z");
  assert.equal(teamInviteWindowStart(Date.parse("2026-12-28T23:59:59.999Z")),
    "2026-12-28T23:00:00.000Z");
  assert.equal(teamInviteWindowStart(Date.parse("2026-12-29T00:00:00.000Z")),
    "2026-12-29T00:00:00.000Z");
  assert.equal(teamInviteWindowStart(0), "1970-01-01T00:00:00.000Z");
});
await t("team-manage: owner+email < limit < lookup; fail-closed 429", () => {
  const src = read("supabase/functions/team-manage/index.ts");
  const owner = src.indexOf('"only the team owner can invite"');
  const email = src.indexOf('"valid email required"');
  const limit = src.indexOf('supabase.rpc("increment_rate_limit"');
  const lookup = src.indexOf('supabase.rpc("lookup_user_id_by_email"');
  assert.ok(owner > -1 && email > owner, "owner checked before email validation");
  assert.ok(limit > email, "limit after owner+email validation");
  assert.ok(lookup > limit, "limit counted before email lookup (probes count)");
  assert.match(src, /p_key_type: TEAM_INVITE_RATE_LIMIT_KEY_TYPE/);
  assert.match(src, /p_key_value: user\.id/);
  assert.match(src, /p_window_start: teamInviteWindowStart\(Date\.now\(\)\)/);
  // RPC error -> 503 (fail-closed); over -> 429 + Retry-After.
  assert.match(src, /if \(rlErr\) \{\s*console\.error\("team-manage: rate limit check failed"/s);
  assert.match(src, /return json\(\{ error: "Temporarily unavailable" \}, 503\);/);
  assert.match(src, /if \(teamInviteOverLimit\(rlCount\)\) \{/);
  assert.match(src, /status: 429, headers: \{ \.\.\.CORS, "Content-Type": "application\/json", "Retry-After": "3600" \}/);
});
console.log(`PASS ${n}/${n}`);
