// team-invite-limit — invite-attempt cap for team-manage
// (2026-12-28 draft).
//
// Invite is consent-based, but attempts were unbounded: a team owner
// could probe emails at line rate (404 "no Aethyro account" vs
// 409/pending is an account-existence oracle) and mint pending
// invites for arbitrary accounts. Cap at 20 attempts/hour/user via
// the existing increment_rate_limit RPC (20261003155311), counted
// before the email lookup so unknown-email probes count too. A legit
// owner needs one invite per teammate. The counter cleanup prunes
// window_start >1h old, so the window is one hour. The caller fails
// CLOSED on RPC error: this is an existence oracle + invite minter,
// not a purchase path, and a legit owner can simply retry
// (deliberate divergence from checkout-limit's fail-open).

export const TEAM_INVITE_MAX_ATTEMPTS_PER_HOUR = 20;
export const TEAM_INVITE_RATE_LIMIT_KEY_TYPE = "team_invite";

export function teamInviteWindowStart(nowMs: number): string {
  return new Date(Math.floor(nowMs / 3600000) * 3600000).toISOString();
}

// count is the post-increment value from increment_rate_limit.
// Non-number/NaN is not "over" here — the caller fails closed on
// RPC error before consulting this.
export function teamInviteOverLimit(count: unknown): boolean {
  return typeof count === "number" && Number.isFinite(count) &&
    count > TEAM_INVITE_MAX_ATTEMPTS_PER_HOUR;
}
