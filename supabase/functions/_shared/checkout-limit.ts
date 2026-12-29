// checkout-limit — session-creation cap for buy-credits +
// setup-auto-topup (2026-12-28 draft).
//
// Pack validation was already sound in both functions, but Stripe
// Checkout Session creation was unbounded per authenticated user:
// line-rate calls burn Stripe API quota and, in buy-credits, write a
// purchase_funnel_events row each, polluting the funnel signal used
// to diagnose checkout abandonment. Cap at 20 creations/hour/user
// across BOTH functions (shared key_type, so alternating endpoints
// does not double the budget) via the existing increment_rate_limit
// RPC (20261003155311). A legit buyer needs one session; the
// frontend's stable attempt_id makes retries idempotent at Stripe.
// The counter cleanup prunes window_start >1h old, so the window is
// one hour. Callers fail OPEN on RPC error: this is an abuse bound,
// not a correctness gate, and a counter outage must not block paying
// customers (deliberate divergence from redeem-referral, which mints
// credits and fails closed).

export const CHECKOUT_MAX_CREATIONS_PER_HOUR = 20;
export const CHECKOUT_RATE_LIMIT_KEY_TYPE = "checkout_create";

export function checkoutWindowStart(nowMs: number): string {
  return new Date(Math.floor(nowMs / 3600000) * 3600000).toISOString();
}

// count is the post-increment value from increment_rate_limit.
// Non-number/NaN is not "over" here — the caller logs the RPC error
// and proceeds (fail-open) before consulting this.
export function checkoutOverLimit(count: unknown): boolean {
  return typeof count === "number" && Number.isFinite(count) &&
    count > CHECKOUT_MAX_CREATIONS_PER_HOUR;
}
