// broadcast-claim — pure helpers for send-newsletter (2026-12-28 draft).
// A broadcast is claimed atomically BEFORE the first Resend chunk, so a
// double-click / timeout-retry / re-POST can never mail the list twice.
// Outcome of the conditional claim UPDATE
// (broadcast_claimed_at=now WHERE slug AND broadcast_claimed_at IS NULL).
export function broadcastClaimOutcome(
  claimed: unknown[] | null,
  error: unknown,
): "claimed" | "already_broadcast" | "failed" {
  if (error) return "failed";
  return claimed && claimed.length > 0 ? "claimed" : "already_broadcast";
}
// On a Resend failure: release the claim only when no chunk was sent, so
// the admin can retry. Once any chunk landed, keeping the claim is the
// only thing preventing a retry from duplicating those recipients; the
// remainder is a manual reconciliation, reported with the sent count.
export function broadcastFailureAction(sentSoFar: number): "release" | "keep" {
  return sentSoFar > 0 ? "keep" : "release";
}
