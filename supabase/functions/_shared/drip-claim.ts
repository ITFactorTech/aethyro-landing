// drip-claim — pure helpers for send-welcome-email (2026-12-28 draft).
// The drip stamp column is the one-time claim: it must be claimed
// atomically BEFORE sending, and the recipient must be derived from
// user_id server-side, never taken from the caller.
export const DRIP_STAMP_COL: Record<string, string> = {
  welcome: "welcome_sent_at",
  engagement: "engagement_sent_at",
  reengagement: "reengagement_sent_at",
};
export function dripStampCol(type: unknown): string | null {
  return typeof type === "string" && Object.hasOwn(DRIP_STAMP_COL, type)
    ? DRIP_STAMP_COL[type]
    : null;
}
// Outcome of the conditional claim UPDATE (stamp=now WHERE stamp IS NULL).
export function claimOutcome(
  claimed: unknown[] | null,
  error: unknown,
): "claimed" | "already_sent" | "failed" {
  if (error) return "failed";
  return claimed && claimed.length > 0 ? "claimed" : "already_sent";
}
