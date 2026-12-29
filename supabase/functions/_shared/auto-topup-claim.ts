// auto-topup-claim — pure helpers for auto-topup-charge (2026-12-28
// draft). The 1h cooldown column IS the attempt claim, stamped
// atomically BEFORE the Stripe charge. The claim UPDATE must also
// re-validate the consent/config snapshot it read (enabled, customer,
// payment method, pack): dashboard writes auto_topup_enabled/pack
// directly and stripe-webhook's setup branch writes customer/pm, so a
// disable or card swap landing between the profile read and the claim
// must stop the charge, not be charged through on stale values. Zero
// claimed rows therefore means cooldown OR config changed — either
// way no charge; the next low-credit trigger re-reads fresh config.
export const AUTO_TOPUP_COOLDOWN_MS = 60 * 60 * 1000;

// Claim succeeds only where last_attempt_at IS NULL OR < cutoff.
export function autoTopupCutoffIso(nowMs: number): string {
  return new Date(nowMs - AUTO_TOPUP_COOLDOWN_MS).toISOString();
}
export function autoTopupClaimOutcome(
  claimed: unknown[] | null,
  error: unknown,
): "claimed" | "cooldown-or-changed" | "failed" {
  if (error) return "failed";
  return claimed && claimed.length > 0 ? "claimed" : "cooldown-or-changed";
}
