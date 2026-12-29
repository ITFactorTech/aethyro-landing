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
