// testimonial-token — shape + TTL for the public feedback link
// (2026-12-28 draft). Tokens are encode(gen_random_bytes(24),'hex'):
// 48 lowercase hex chars. The 90-day TTL is enforced in the RPCs
// (migration 20261228000010, from coalesce(email_sent_at,
// requested_at)); keep the two in sync. feedback.html already told
// users a link "may have expired" before any expiry existed.
export const TESTIMONIAL_TOKEN_TTL_DAYS = 90;
export const MAX_CONTENT_LEN = 1000;
export const MAX_NAME_LEN = 80;

const TOKEN_RE = /^[0-9a-f]{48}$/;

export function isTestimonialToken(v: unknown): v is string {
  return typeof v === "string" && TOKEN_RE.test(v);
}

export interface SubmitBody {
  token: string;
  content: string;
  displayName: string;
  consent: boolean;
}

// Returns null on any bad shape (non-string fields used to throw on
// .trim() -> unhandled 500). Caller maps null to 400.
export function parseSubmitBody(body: unknown): SubmitBody | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const b = body as Record<string, unknown>;
  if (!isTestimonialToken(b.token)) return null;
  if (typeof b.content !== "string") return null;
  if (b.display_name !== undefined && typeof b.display_name !== "string") return null;
  const content = b.content.trim();
  if (!content || content.length > MAX_CONTENT_LEN) return null;
  return {
    token: b.token,
    content,
    displayName: ((b.display_name as string) || "").trim().slice(0, MAX_NAME_LEN),
    consent: b.consent === true,
  };
}
