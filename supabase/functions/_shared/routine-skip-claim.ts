// routine-skip-claim — pure helpers for send-routine-result-email's
// skipped (no-credits) branch (2026-12-28 draft). That branch had no
// dedup: run-routines invokes it on every skipped slot, so an hourly
// routine on an empty balance mailed 24x/day indefinitely. The
// skipped_email_warned_at column IS the claim: stamped atomically
// BEFORE Resend, conditional on null or older than the cutoff, so at
// most one skipped mail per routine per cooldown window. The result
// branch is per-completed-run opt-in and is not claimed.
export const ROUTINE_SKIP_COOLDOWN_HOURS = 24;

// Claim succeeds only where warned_at IS NULL OR warned_at < cutoff.
export function routineSkipCutoffIso(nowMs: number): string {
  return new Date(nowMs - ROUTINE_SKIP_COOLDOWN_HOURS * 3_600_000).toISOString();
}
export function routineSkipClaimOutcome(
  claimed: unknown[] | null,
  error: unknown,
): "claimed" | "cooldown" | "failed" {
  if (error) return "failed";
  return claimed && claimed.length > 0 ? "claimed" : "cooldown";
}
// Explicit Resend non-ok = known not sent: release own claim to just
// before the cutoff so the next skipped slot retries immediately.
// Thrown fetch = unknown outcome: caller keeps the claim.
export function routineSkipReleaseIso(nowMs: number): string {
  return new Date(nowMs - ROUTINE_SKIP_COOLDOWN_HOURS * 3_600_000 - 1000).toISOString();
}
