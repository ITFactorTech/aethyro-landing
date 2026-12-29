// HaveIBeenPwned breached-password check (k-anonymity Range API).
// Only the first 5 chars of the SHA-1 hash ever leave the process.
//
// Fail-open by design (matches the client-side checks in signup/login):
// a non-ok response, a network error, or a timeout all mean "not known
// leaked" so an HIBP outage cannot block signups. The timeout is what
// makes fail-open real — without it a stalled HIBP hangs the auth hook
// (and, client-side, the signup button) instead of failing open. The
// timer stays armed through the body read so a slow-drip response is
// bounded too, not just slow headers.

export const HIBP_TIMEOUT_MS = 3000;
// Padded range responses are tens of KiB; anything far larger is not a
// range response we should spend time parsing.
export const HIBP_MAX_BODY_CHARS = 256 * 1024;

async function sha1Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
}

export async function checkHibp(
  password: string,
  opts: { fetchFn?: typeof fetch; timeoutMs?: number } = {},
): Promise<boolean> {
  const fetchFn = opts.fetchFn ?? fetch;
  const sha1 = await sha1Hex(password);
  const prefix = sha1.slice(0, 5);
  const suffix = sha1.slice(5);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? HIBP_TIMEOUT_MS);
  try {
    const res = await fetchFn(`https://api.pwnedpasswords.com/range/${prefix}`, {
      headers: { "Add-Padding": "true" },
      signal: ctrl.signal,
    });
    if (!res.ok) {
      console.warn(`HIBP ${res.status}; allowing signup`);
      return false;
    }
    const body = await res.text();
    if (body.length > HIBP_MAX_BODY_CHARS) {
      console.warn(`HIBP body ${body.length} chars; allowing signup`);
      return false;
    }
    for (const line of body.split("\r\n")) {
      const [s, c] = line.split(":");
      if (s === suffix && parseInt(c, 10) > 0) return true;
    }
    return false;
  } catch (err) {
    console.warn("HIBP check failed; allowing signup:", err instanceof Error ? err.name : err);
    return false;
  } finally {
    clearTimeout(timer);
  }
}

// Hook-request guards (2026-12-29 draft). check-leaked-password is
// public (verify_jwt=false) and fails open with no signature header
// by design, so its input shape is attacker-controlled: bound the
// body and password before hashing/fetching, and bound outbound
// HIBP calls globally (the caller IP is Supabase Auth egress,
// shared by every signup — per-IP limiting would throttle legit
// signups, a global cap only degrades to the existing fail-open).
export const MAX_HOOK_BODY_CHARS = 16_384;
export const MAX_PASSWORD_LEN = 1024;
export const HIBP_HOOK_HOURLY_CAP = 600;

export function isCheckablePassword(v: unknown): v is string {
  return typeof v === "string" && v.length >= 1 && v.length <= MAX_PASSWORD_LEN;
}

export function isHexSignature(hex: string): boolean {
  return hex.length >= 2 && hex.length % 2 === 0 && /^[0-9a-fA-F]+$/.test(hex);
}

function b64UrlJson(part: string): Record<string, unknown> | null {
  try {
    const bin = atob(part.replace(/-/g, "+").replace(/_/g, "/"));
    const j = JSON.parse(bin);
    return j && typeof j === "object" ? j : null;
  } catch {
    return null;
  }
}

// Claims sanity for the hook JWT, checked only after the HMAC
// verifies: alg pinned to HS256 (the only alg verifyJwt implements),
// exp/nbf/iat enforced only when present and numeric so an unknown
// Supabase claim shape cannot break legit hook calls — but a
// captured token with an exp does expire.
export function hookJwtClaimsValid(
  headerB64: string,
  payloadB64: string,
  nowSec: number,
): boolean {
  const header = b64UrlJson(headerB64);
  const payload = b64UrlJson(payloadB64);
  if (!header || !payload) return false;
  if (header.alg !== "HS256") return false;
  const num = (v: unknown) => typeof v === "number" && Number.isFinite(v) ? v : null;
  const exp = num(payload.exp);
  if (exp !== null && exp <= nowSec) return false;
  const nbf = num(payload.nbf);
  if (nbf !== null && nbf > nowSec + 60) return false;
  const iat = num(payload.iat);
  if (iat !== null && iat > nowSec + 300) return false;
  return true;
}

export function hibpWindowStart(nowMs: number): string {
  const d = new Date(nowMs);
  d.setUTCMinutes(0, 0, 0);
  return d.toISOString();
}

export function hibpOverCap(count: unknown): boolean {
  return typeof count === "number" && Number.isFinite(count) && count > HIBP_HOOK_HOURLY_CAP;
}
