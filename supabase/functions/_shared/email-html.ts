// email-html (2026-12-28 draft): escaping for values spliced into HTML
// mail from hello@aethyro.com. Callers: send-routine-result-email,
// send-low-credit-email, send-testimonial-request. Previously firstName
// (user_metadata, user-controlled at signup), routine_name
// (user-controlled) and result_text (LLM/tool output, steerable by
// injected retrieved content) went in raw, so a routine result carrying
// <a href="evil">Top up</a> rendered as a real link in a trusted-sender
// email. Onboarding/newsletter/welcome already escaped their copies.

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Escaped display first name from auth user_metadata, non-string-safe. */
export function safeFirstName(
  metadata: Record<string, unknown> | null | undefined,
  email: string,
): string {
  const first = metadata?.first_name;
  const full = metadata?.full_name;
  const raw =
    (typeof first === "string" && first.trim()) ||
    (typeof full === "string" && full.trim().split(/\s+/)[0]) ||
    email.split("@")[0] ||
    "there";
  return escapeHtml(String(raw).slice(0, 80));
}

/** Subject-line fragment: control chars (incl. CRLF) stripped, capped. */
export function safeSubjectPart(s: string, cap = 120): string {
  // deno-lint-ignore no-control-regex
  return s.replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, cap);
}
