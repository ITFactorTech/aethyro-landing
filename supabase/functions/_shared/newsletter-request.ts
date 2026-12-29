// newsletter-request — pure guards for send-newsletter (2026-12-29 draft).
// The dangerous case: test_to present but empty/whitespace is falsy, so
// the old handler fell through to a full-list broadcast. Here a present
// test_to must be a valid email or the request is rejected — it can
// never silently become a broadcast. Only an ABSENT test_to broadcasts.
export const MAX_NEWSLETTER_BODY_CHARS = 4096;
export const MAX_SLUG_LEN = 200;
export const MAX_EMAIL_LEN = 254;
export const SIGNUP_PAGE_SIZE = 1000;
export const SUBSCRIBER_PAGE_SIZE = 1000;

const CONTROL_OR_SPACE = /[\s\u0000-\u001f\u007f]/;

export function isValidSlug(slug: unknown): slug is string {
  return typeof slug === "string" && slug.length >= 1 &&
    slug.length <= MAX_SLUG_LEN && !CONTROL_OR_SPACE.test(slug);
}

// Conservative shape check for a single recipient: one @, no separators
// that could smuggle a second address into Resend's `to`, dotted domain.
export function isEmailAddress(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const email = value.trim();
  if (email.length < 3 || email.length > MAX_EMAIL_LEN) return false;
  if (/[\s\u0000-\u001f\u007f,;<>"]/.test(email)) return false;
  const at = email.indexOf("@");
  if (at <= 0 || at !== email.lastIndexOf("@")) return false;
  const domain = email.slice(at + 1);
  return domain.length >= 3 && domain.includes(".") &&
    !domain.startsWith(".") && !domain.endsWith(".") &&
    !domain.includes("..");
}

export type NewsletterRequest =
  | { ok: true; slug: string; testTo: string | null }
  | { ok: false; error: string };

export function parseNewsletterRequest(body: unknown): NewsletterRequest {
  if (!body || typeof body !== "object" || Array.isArray(body))
    return { ok: false, error: "slug required" };
  const { slug, test_to } = body as Record<string, unknown>;
  if (!isValidSlug(slug)) return { ok: false, error: "slug required" };
  if (test_to === undefined) return { ok: true, slug, testTo: null };
  if (!isEmailAddress(test_to))
    return { ok: false, error: "test_to must be a valid email address" };
  return { ok: true, slug, testTo: test_to.trim() };
}

// Trim, drop non-email rows, dedupe case-insensitively (first wins).
// Junk rows otherwise reach Resend and can fail a whole 100-chunk
// mid-broadcast, leaving a partial send with the claim retained.
export function cleanRecipients(raw: unknown[]): { recipients: string[]; dropped: number } {
  const seen = new Set<string>();
  const recipients: string[] = [];
  let dropped = 0;
  for (const value of raw) {
    if (!isEmailAddress(value)) { dropped++; continue; }
    const email = value.trim();
    const key = email.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    recipients.push(email);
  }
  return { recipients, dropped };
}
