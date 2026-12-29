// CORS locked to aethyro.com (+ preview subdomains); was a bare "*" on the
// OPTIONS preflight. See chat/index.ts v48's comment for the rationale.
// This function's actual data responses never carried CORS headers at
// all (internal-only, auth'd via X-Internal-Key, never called from a
// browser), so this only tightens the OPTIONS preflight, not a real gap.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2?target=deno";
import { safeFirstName } from "../_shared/email-html.ts";
import { resendTimeoutSignal } from "../_shared/resend.ts";
import {
  lowCreditClaimOutcome,
  lowCreditCutoffIso,
  lowCreditReleaseIso,
} from "../_shared/low-credit-claim.ts";

const ALLOWED_ORIGINS = ["https://aethyro.com", "https://www.aethyro.com"];
const PREVIEW_ORIGIN_RE = /^https:\/\/[a-z0-9-]+-aethyro-landing\.[a-z0-9-]+\.workers\.dev$/;
function corsHeadersFor(req: Request) {
  const origin = req.headers.get("Origin") || "";
  const allowOrigin = ALLOWED_ORIGINS.includes(origin) || PREVIEW_ORIGIN_RE.test(origin)
    ? origin
    : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Headers": "content-type, x-internal-key",
    "Vary": "Origin",
  };
}

const RESEND_KEY = Deno.env.get("RESEND_API_KEY")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const FROM = "Robert at Aethyro <hello@aethyro.com>";
const REPLY_TO = "leer4030@gmail.com";
const BUY_URL = "https://aethyro.com/#pricing";

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  SERVICE_ROLE_KEY
);

function emailHtml(firstName: string, balance: number, depleted: boolean): string {
  const intro = depleted
    ? `<p>Hey ${firstName},</p><p>You're out of credits — your AI chat is paused until you top up.</p>`
    : `<p>Hey ${firstName},</p><p>You're down to <strong>${balance} credits</strong> — enough for a few more conversations before your AI goes quiet.</p>`;
  return `<!DOCTYPE html>
<html>
<body style="font-family:sans-serif;max-width:600px;margin:40px auto;color:#1a1a1a;line-height:1.6;background:#fff">
  <p style="font-size:13px;color:#888;font-family:monospace;margin-bottom:24px">AETHYRO</p>
  ${intro}
  <p>Top up now and keep going without interruption. Credits never expire, so anything you add stays until you use it.</p>
  <p style="margin:28px 0">
    <a href="${BUY_URL}" style="display:inline-block;background:#ff4d00;color:#fff;padding:12px 28px;text-decoration:none;border-radius:8px;font-weight:700;font-size:15px">Top up credits &rarr;</a>
  </p>
  <p style="color:#666;font-size:14px">200 credits &nbsp;&middot;&nbsp; 600 credits &nbsp;&middot;&nbsp; 2,000 credits &nbsp;&middot;&nbsp; 7,000 credits<br/>Starting at $4. No subscription. No expiry.</p>
  <hr style="margin:32px 0;border:none;border-top:1px solid #eee"/>
  <p style="font-size:12px;color:#999">Aethyro &middot; <a href="https://aethyro.com" style="color:#999">aethyro.com</a><br/>You received this because your credit balance is ${depleted ? "depleted" : "running low"}.</p>
</body>
</html>`;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeadersFor(req) });
  }

  // Require the service role key as a shared internal secret
  const internalKey = req.headers.get("X-Internal-Key");
  if (!SERVICE_ROLE_KEY || internalKey !== SERVICE_ROLE_KEY) {
    return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 });
  }

  let body: { user_id?: string; balance?: number; depleted?: boolean };
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: "invalid JSON" }), { status: 400 });
  }

  const { user_id, balance, depleted } = body;
  if (typeof user_id !== "string" || typeof balance !== "number" || !Number.isFinite(balance)) {
    return new Response(JSON.stringify({ error: "user_id and balance required" }), { status: 400 });
  }

  // "depleted" (balance <= 0) uses its own cooldown column, separate from
  // the 1-30-credit warning's, so a user who blew past the warning window
  // in one large reply isn't blocked from this email by an unrelated
  // cooldown they never actually triggered.
  const cooldownColumn = depleted ? "credits_depleted_warned_at" : "low_credit_warned_at";

  // Get user email from auth.users first, so a 404 burns no claim.
  const { data: userData, error: userErr } = await supabase.auth.admin.getUserById(user_id);
  if (userErr || !userData?.user?.email) {
    return new Response(JSON.stringify({ error: "user not found" }), { status: 404 });
  }

  const email = userData.user.email;
  const firstName = safeFirstName(userData.user.user_metadata, email);

  // Atomic cooldown claim BEFORE Resend (was check-then-send-then-mark:
  // concurrent finalizes both mailed, a lost mark re-mailed, and a
  // missing profile mailed every call). The claim stamp is the mark;
  // there is no post-send update. 0 rows = inside 7-day cooldown or no
  // profile row — fail closed either way.
  const claimTs = new Date().toISOString();
  const { data: claimed, error: claimErr } = await supabase
    .from("profiles")
    .update({ [cooldownColumn]: claimTs })
    .eq("id", user_id)
    .or(`${cooldownColumn}.is.null,${cooldownColumn}.lt.${lowCreditCutoffIso(Date.now())}`)
    .select("id");
  const outcome = lowCreditClaimOutcome(claimed, claimErr);
  if (outcome === "failed") {
    console.error("low-credit claim error", claimErr);
    return new Response(JSON.stringify({ error: "cooldown claim failed" }), { status: 503 });
  }
  if (outcome === "cooldown") {
    return new Response(JSON.stringify({ skipped: true, reason: "cooldown" }), {
      headers: { "Content-Type": "application/json" },
    });
  }

  // Send via Resend
  let res: Response;
  try {
    res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: FROM,
        reply_to: REPLY_TO,
        to: email,
        subject: depleted ? "Your Aethyro credits ran out" : `You have ${balance} Aethyro credits left`,
        html: emailHtml(firstName, balance, !!depleted),
      }),
      signal: resendTimeoutSignal(),
    });
  } catch (e) {
    // Unknown whether Resend accepted it: keep the claim rather than
    // risk a duplicate on the next trigger.
    console.error("Resend fetch threw, claim kept", e);
    return new Response(JSON.stringify({ error: "send outcome unknown, claim kept" }), { status: 502 });
  }

  const resData = await res.json().catch(() => ({}));
  if (!res.ok) {
    // Known not sent: release only our own claim so a later trigger
    // retries instead of waiting out 7 days.
    console.error("Resend error", resData);
    const { error: relErr } = await supabase
      .from("profiles")
      .update({ [cooldownColumn]: lowCreditReleaseIso(Date.now()) })
      .eq("id", user_id)
      .eq(cooldownColumn, claimTs);
    if (relErr) console.error("low-credit claim release failed (cooldown burned)", relErr.message);
    return new Response(JSON.stringify({ error: resData }), { status: 500 });
  }

  return new Response(JSON.stringify({ sent: true, id: resData.id }), {
    headers: { "Content-Type": "application/json" },
  });
});
