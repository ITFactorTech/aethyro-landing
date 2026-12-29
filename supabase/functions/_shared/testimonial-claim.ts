// testimonial-claim — once-ever request email claim (2026-12-28 draft).
// The testimonials row is inserted before the email sends, so a failed
// send used to burn the ask forever and a duplicate invoke could
// double-send. email_claimed_at is a short pre-send lease (atomic
// update in send-testimonial-request); email_sent_at is permanent.
// An explicit Resend failure releases the lease for retry on the next
// chat; a thrown/unknown outcome keeps it, and lease expiry is the
// recovery path. Keep the lease in sync with the 10-minute window in
// request_testimonial_if_eligible (migration 20261228000009).
export const TESTIMONIAL_CLAIM_LEASE_MS = 600_000; // 10 minutes

export function testimonialClaimCutoffIso(nowMs: number): string {
  return new Date(nowMs - TESTIMONIAL_CLAIM_LEASE_MS).toISOString();
}

export type TestimonialClaimOutcome = "claimed" | "already" | "failed";

export function testimonialClaimOutcome(
  rows: unknown,
  error: unknown,
): TestimonialClaimOutcome {
  if (error) return "failed";
  return Array.isArray(rows) && rows.length > 0 ? "claimed" : "already";
}
