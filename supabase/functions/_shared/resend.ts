// Resend fetch timeouts (2026-12-29 draft). Every other outbound fetch
// in supabase/functions already carries a timeout (8-15s); the Resend
// sends did not, so a stalled connection hung the invocation to the
// edge wall-clock kill — with the pre-send claim (broadcast/onboarding/
// low-credit/testimonial/welcome) already taken and no error path run.
// A timeout abort throws like any network failure = unknown outcome
// (Resend may have accepted), so each caller's existing catch decides
// claim release/keep exactly as before; only the hang is bounded.
export const RESEND_TIMEOUT_MS = 10_000;
export const RESEND_BATCH_TIMEOUT_MS = 20_000; // 100-recipient batch chunk

export function resendTimeoutSignal(ms: number = RESEND_TIMEOUT_MS): AbortSignal {
  return AbortSignal.timeout(ms);
}
