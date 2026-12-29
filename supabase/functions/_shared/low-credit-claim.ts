// low-credit-claim — pure helpers for send-low-credit-email (2026-12-28
// draft). The 7-day cooldown column IS the claim: it is stamped
// atomically BEFORE Resend, conditional on being null or older than the
// cutoff, so concurrent chat finalizes cannot both mail. There is no
// post-send mark to lose.
export const LOW_CREDIT_COOLDOWN_DAYS = 7;

// Claim succeeds only where col IS NULL OR col < cutoff.
export function lowCreditCutoffIso(nowMs: number): string {
  return new Date(nowMs - LOW_CREDIT_COOLDOWN_DAYS * 86_400_000).toISOString();
}
export function lowCreditClaimOutcome(
  claimed: unknown[] | null,
  error: unknown,
): "claimed" | "cooldown" | "failed" {
  if (error) return "failed";
  return claimed && claimed.length > 0 ? "claimed" : "cooldown";
}
// Explicit Resend non-ok = known not sent: release own claim to just
// before the cutoff so the next trigger retries immediately, without
// pretending no warning was ever attempted (timestamp stays truthful
// to within the cooldown window). Thrown fetch = unknown outcome:
// caller keeps the claim (one possible duplicate beats 7d silence
// only when we KNOW nothing sent).
export function lowCreditReleaseIso(nowMs: number): string {
  return new Date(nowMs - LOW_CREDIT_COOLDOWN_DAYS * 86_400_000 - 1000).toISOString();
}
