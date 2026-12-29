// Supabase Auth Hook: fires on signup before the user is created.
// Blocks passwords found in the HaveIBeenPwned breached-password database.
// Uses the k-anonymity Range API — only the first 5 chars of the SHA-1 hash
// are ever sent, so the plaintext password never leaves the user's request.
//
// NOTE: Supabase free tier does NOT include the plaintext password in the
// before_user_created hook payload. The client-side HIBP check in signup.html
// is the primary defense. This hook provides defense-in-depth for future
// hook types or plan upgrades that do expose the password.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2?target=deno";
import {
  checkHibp,
  hibpOverCap,
  hibpWindowStart,
  hookJwtClaimsValid,
  isCheckablePassword,
  isHexSignature,
  MAX_HOOK_BODY_CHARS,
} from "../_shared/hibp.ts";

const HOOK_SECRET = Deno.env.get("HOOK_SECRET");

// Verify HMAC-SHA256 — Supabase sends "sha256=<hex>" in x-supabase-signature.
async function verifyHmac(secret: string, body: string, sigHeader: string): Promise<boolean> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw", encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" }, false, ["verify"]
  );
  const hex = sigHeader.startsWith("sha256=") ? sigHeader.slice(7) : sigHeader;
  if (!isHexSignature(hex)) return false;
  try {
    const sigBytes = Uint8Array.from(hex.match(/.{2}/g)!.map((b) => parseInt(b, 16)));
    return crypto.subtle.verify("HMAC", key, sigBytes, encoder.encode(body));
  } catch {
    return false;
  }
}

// Verify a JWT Bearer token signed with the hook secret (HS256).
async function verifyJwt(secret: string, token: string): Promise<boolean> {
  try {
    const [headerB64, payloadB64, sigB64] = token.split(".");
    if (!headerB64 || !payloadB64 || !sigB64) return false;
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw", encoder.encode(secret),
      { name: "HMAC", hash: "SHA-256" }, false, ["verify"]
    );
    const data = encoder.encode(`${headerB64}.${payloadB64}`);
    const sig = Uint8Array.from(atob(sigB64.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
    if (!(await crypto.subtle.verify("HMAC", key, sig, data))) return false;
    // Signature valid is not enough forever: pin alg, honor exp/nbf/iat
    // when present (see _shared/hibp.ts hookJwtClaimsValid).
    return hookJwtClaimsValid(headerB64, payloadB64, Math.floor(Date.now() / 1000));
  } catch {
    return false;
  }
}

async function isAuthorized(req: Request, body: string): Promise<boolean> {
  if (!HOOK_SECRET) return true;

  const hmacSig = req.headers.get("x-supabase-signature");
  if (hmacSig) return verifyHmac(HOOK_SECRET, body, hmacSig);

  const auth = req.headers.get("authorization") ?? "";
  if (auth.startsWith("Bearer ")) return verifyJwt(HOOK_SECRET, auth.slice(7));

  // No signature header found — fail open to avoid blocking signups due to
  // header format mismatches. The client-side HIBP check is the primary guard.
  console.warn("hook: no signature header found — allowing (client-side check is primary)");
  return true;
}

interface HookPayload {
  type: "BEFORE_USER_CREATED";
  event: { user: { email: string } };
  password?: string;
}

const JSON_HEADERS = { "Content-Type": "application/json" };

// Global hourly cap on outbound HIBP checks (2026-12-29 draft). This
// endpoint is public and fails open without a signature header, so
// without a cap anyone can drive one padded HIBP range fetch per
// POST at line rate. Caller IP is Supabase Auth egress (shared), so
// the cap is global: over cap skips the check and allows — the same
// degradation as an HIBP outage, client-side check stays primary.
// RPC error / missing env also proceed: this is the signup path and
// must never block on the limiter. A flood can exhaust the cap for
// the hour; accepted tradeoff vs unbounded outbound fetches.
async function hibpBudgetExhausted(): Promise<boolean> {
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return false;
  try {
    const supa = createClient(url, key);
    const { data, error } = await supa.rpc("increment_rate_limit", {
      p_key_type: "hibp_hook",
      p_key_value: "global",
      p_window_start: hibpWindowStart(Date.now()),
    });
    if (error) {
      console.warn("hook: rate limit check failed, allowing check:", error.message);
      return false;
    }
    return hibpOverCap(data);
  } catch (e) {
    console.warn("hook: rate limit check threw, allowing check:", e instanceof Error ? e.name : e);
    return false;
  }
}

Deno.serve(async (req) => {
  try {
    const rawBody = await req.text();
    if (rawBody.length > MAX_HOOK_BODY_CHARS) {
      // Not a legit hook payload (those are small). Allow without an
      // oracle answer or an HIBP call; signup semantics stay fail-open.
      console.warn(`hook: oversized body ${rawBody.length} chars, allowing unchecked`);
      return new Response(JSON.stringify({}), { headers: JSON_HEADERS });
    }

    if (!(await isAuthorized(req, rawBody))) {
      console.warn("hook: unauthorized request rejected");
      return new Response(
        JSON.stringify({ error: { http_code: 401, message: "Unauthorized" } }),
        { status: 200, headers: JSON_HEADERS }
      );
    }

    const payload: HookPayload = JSON.parse(rawBody);

    if (!isCheckablePassword(payload.password)) {
      // Free-tier hook: password not included in payload. Also covers
      // non-string / oversized junk. Client-side check handles this.
      return new Response(JSON.stringify({}), { headers: JSON_HEADERS });
    }

    if (await hibpBudgetExhausted()) {
      console.warn("hook: hourly HIBP budget exhausted, allowing unchecked");
      return new Response(JSON.stringify({}), { headers: JSON_HEADERS });
    }

    if (await checkHibp(payload.password)) {
      return new Response(
        JSON.stringify({
          error: {
            http_code: 422,
            message: "This password has appeared in a data breach. Please choose a different password.",
          },
        }),
        { status: 200, headers: JSON_HEADERS }
      );
    }

    return new Response(JSON.stringify({}), { headers: JSON_HEADERS });
  } catch (err) {
    console.error("check-leaked-password error:", err);
    return new Response(JSON.stringify({}), { headers: JSON_HEADERS }); // fail open
  }
});
