// referral-limit — attempt cap for redeem-referral (2026-12-28 draft).
//
// Referral codes are 8 hex chars (2^32), but redemption attempts were
// unbounded inside an account's 72h window: line-rate guessing, and a
// hit mints 100cr to the guesser plus 100cr to the code owner. Cap at
// 10 attempts/hour/user via the existing increment_rate_limit RPC
// (20261003155311): 720 guesses max per account lifetime window vs
// 2^32 codes, while a legit user needs exactly one. The counter
// cleanup prunes window_start >1h old, so the window is one hour.

export const REFERRAL_MAX_ATTEMPTS_PER_HOUR = 10;

export function referralWindowStart(nowMs: number): string {
  return new Date(Math.floor(nowMs / 3600000) * 3600000).toISOString();
}

// count is the post-increment value from increment_rate_limit.
// Non-number/NaN is not "over" here — the caller fails closed on RPC
// error before consulting this.
export function referralOverLimit(count: unknown): boolean {
  return typeof count === "number" && Number.isFinite(count) &&
    count > REFERRAL_MAX_ATTEMPTS_PER_HOUR;
}
