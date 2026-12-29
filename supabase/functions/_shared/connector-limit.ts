// connector-limit — connect/query caps for connector-proxy
// (2026-12-29 draft).
//
// connect was unbounded: every attempt makes a GitHub/Notion call
// with a caller-supplied token from Aethyro's egress, i.e. a
// token-guessing / credential-validation oracle at line rate, and
// each success overwrites the stored token. Frontend use is a
// manual form submit, so 20 attempts/hour/user is generous.
// query was an unbounded own-token proxy: it burns the user's
// upstream quota (GitHub search especially), read_file returns up
// to 20k chars per call, and every call costs a function
// invocation plus a token-decrypt RPC. No frontend caller exists
// (chat.html uses connect/disconnect/list only); agent/API
// consumers are bursty but bounded, so 120/hour/user (2/min
// sustained). Separate key types: query traffic must not lock a
// user out of reconnecting, and vice versa. Both counted before
// any upstream call (connect guesses count; query counts before
// the token-decrypt RPC) via the existing increment_rate_limit
// RPC (20261003155311); the counter cleanup prunes window_start
// >1h old, so the window is one fixed UTC hour. The caller fails
// CLOSED on RPC error for both: neither is a purchase path and a
// legit caller can retry (team-invite precedent, deliberate
// divergence from checkout-limit's fail-open).

export const CONNECTOR_CONNECT_MAX_PER_HOUR = 20;
export const CONNECTOR_CONNECT_RATE_LIMIT_KEY_TYPE = "connector_connect";
export const CONNECTOR_QUERY_MAX_PER_HOUR = 120;
export const CONNECTOR_QUERY_RATE_LIMIT_KEY_TYPE = "connector_query";

export function connectorWindowStart(nowMs: number): string {
  return new Date(Math.floor(nowMs / 3600000) * 3600000).toISOString();
}

// count is the post-increment value from increment_rate_limit.
// Non-number/NaN is not "over" here — the caller fails closed on
// RPC error before consulting this.
export function connectorOverLimit(count: unknown, max: number): boolean {
  return typeof count === "number" && Number.isFinite(count) && count > max;
}
