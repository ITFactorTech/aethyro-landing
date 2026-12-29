// send-routine-result-email v2 — adds a skipped:true branch: run-routines
// now also calls this when a scheduled run is skipped for lack of credits
// (previously a fully silent skip, see run-routines v4's own comment) --
// same email_on_result opt-in, a different subject/body/CTA (buy credits,
// not "open Aethyro") so the two cases read as clearly different things.
// send-routine-result-email v1 — the return-visit hook: run-routines calls
// this right after a routine's scheduled/webhook/chained/manual run
// completes successfully, if that routine has email_on_result = true, so
// a result produced while the user wasn't looking at the app is still a
// reason to come back, instead of sitting silently in the Routines tab
// until they happen to open it. Same internal-auth pattern as
// send-low-credit-email (X-Internal-Key, not a Supabase session JWT,
// since the caller is run-routines' own service-role client, never a
// real user).
// CORS locked to aethyro.com (+ preview subdomains); was a bare "*" on the
// OPTIONS preflight. See chat/index.ts v48's comment for the rationale.
// This function's actual data responses never carried CORS headers at
// all (internal-only, auth'd via X-Internal-Key, never called from a
// browser), so this only tightens the OPTIONS preflight, not a real gap.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2?target=deno";
import { escapeHtml, safeFirstName, safeSubjectPart } from "../_shared/email-html.ts";
import { resendTimeoutSignal } from "../_shared/resend.ts";
import {
  routineSkipClaimOutcome,
  routineSkipCutoffIso,
  routineSkipReleaseIso,
} from "../_shared/routine-skip-claim.ts";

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
const FROM = "Aethyro <hello@aethyro.com>";
const CHAT_URL = "https://aethyro.com/app/chat.html";
const BUY_URL = "https://aethyro.com/#pricing"; // never a bare Stripe link, see CLAUDE.md's hard security constraint

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  SERVICE_ROLE_KEY,
);

function emailHtml(firstName: string, routineName: string, resultText: string): string {
  const preview = escapeHtml(resultText.length > 600 ? resultText.slice(0, 600) + "…" : resultText);
  routineName = escapeHtml(routineName);
  return `<!DOCTYPE html>
<html>
<body style="font-family:sans-serif;max-width:600px;margin:40px auto;color:#1a1a1a;line-height:1.6;background:#fff">
  <p style="font-size:13px;color:#888;font-family:monospace;margin-bottom:24px">AETHYRO</p>
  <p>Hey ${firstName},</p>
  <p>Your routine "<strong>${routineName}</strong>" just ran — here's what it found:</p>
  <div style="background:#f6f6f6;border-left:3px solid #ff4d00;padding:14px 18px;margin:20px 0;white-space:pre-wrap;font-size:14.5px">${preview}</div>
  <p style="margin:28px 0">
    <a href="${CHAT_URL}" style="display:inline-block;background:#ff4d00;color:#fff;padding:12px 28px;text-decoration:none;border-radius:8px;font-weight:700;font-size:15px">Open Aethyro &rarr;</a>
  </p>
  <hr style="margin:32px 0;border:none;border-top:1px solid #eee"/>
  <p style="font-size:12px;color:#999">Aethyro &middot; <a href="https://aethyro.com" style="color:#999">aethyro.com</a><br/>You received this because "${routineName}" has email notifications turned on — toggle it off any time in the Routines tab.</p>
</body>
</html>`;
}

function skippedEmailHtml(firstName: string, routineName: string): string {
  routineName = escapeHtml(routineName);
  return `<!DOCTYPE html>
<html>
<body style="font-family:sans-serif;max-width:600px;margin:40px auto;color:#1a1a1a;line-height:1.6;background:#fff">
  <p style="font-size:13px;color:#888;font-family:monospace;margin-bottom:24px">AETHYRO</p>
  <p>Hey ${firstName},</p>
  <p>Your routine "<strong>${routineName}</strong>" was scheduled to run just now, but didn't — your account is out of credits, so it was skipped. It'll keep trying on its usual schedule, but it won't actually run until there's a balance to run it with.</p>
  <p style="margin:28px 0">
    <a href="${BUY_URL}" style="display:inline-block;background:#ff4d00;color:#fff;padding:12px 28px;text-decoration:none;border-radius:8px;font-weight:700;font-size:15px">Top up credits &rarr;</a>
  </p>
  <hr style="margin:32px 0;border:none;border-top:1px solid #eee"/>
  <p style="font-size:12px;color:#999">Aethyro &middot; <a href="https://aethyro.com" style="color:#999">aethyro.com</a><br/>You received this because "${routineName}" has email notifications turned on — toggle it off any time in the Routines tab.</p>
</body>
</html>`;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeadersFor(req) });
  }

  const internalKey = req.headers.get("X-Internal-Key");
  if (!SERVICE_ROLE_KEY || internalKey !== SERVICE_ROLE_KEY) {
    return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 });
  }

  let body: { user_id?: string; routine_id?: string; routine_name?: string; result_text?: string; skipped?: boolean; reason?: string };
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: "invalid JSON" }), { status: 400 });
  }

  const { user_id, routine_id, routine_name, result_text, skipped } = body;
  if (typeof user_id !== "string" || typeof routine_name !== "string" || !routine_name ||
      (!skipped && typeof result_text !== "string")) {
    return new Response(JSON.stringify({ error: "user_id, routine_name, and (result_text or skipped) required" }), { status: 400 });
  }

  const { data: userData, error: userErr } = await supabase.auth.admin.getUserById(user_id);
  if (userErr || !userData?.user?.email) {
    return new Response(JSON.stringify({ error: "user not found" }), { status: 404 });
  }

  const email = userData.user.email;
  const firstName = safeFirstName(userData.user.user_metadata, email);

  // Skipped-mail cooldown claim (2026-12-28 draft): this branch had no
  // dedup, so an hourly routine on an empty balance mailed every slot.
  // Claim skipped_email_warned_at atomically BEFORE Resend (null or
  // >24h old); the claim IS the mark, no post-send update to lose.
  // Recipient resolved above first, so a 404 burns no claim. 0 rows =
  // cooldown (incl. deleted/not-owned routine, fail-closed); claim
  // error = 503, no mail. No routine_id (old caller) = legacy
  // unclaimed send until run-routines deploys. Result mail unclaimed.
  let claimTs: string | null = null;
  if (skipped && typeof routine_id === "string" && routine_id) {
    claimTs = new Date().toISOString();
    const { data: claimed, error: claimErr } = await supabase
      .from("user_routines")
      .update({ skipped_email_warned_at: claimTs })
      .eq("id", routine_id)
      .eq("user_id", user_id)
      .or(`skipped_email_warned_at.is.null,skipped_email_warned_at.lt.${routineSkipCutoffIso(Date.now())}`)
      .select("id");
    const outcome = routineSkipClaimOutcome(claimed, claimErr);
    if (outcome === "failed") {
      console.error("routine-skip cooldown claim failed", claimErr?.message);
      return new Response(JSON.stringify({ error: "cooldown claim failed" }), { status: 503 });
    }
    if (outcome === "cooldown") {
      return new Response(JSON.stringify({ skipped: true, reason: "cooldown" }), {
        headers: { "Content-Type": "application/json" },
      });
    }
  }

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
      to: email,
      subject: skipped ? `Your "${safeSubjectPart(routine_name)}" didn't run — out of credits` : `Your "${safeSubjectPart(routine_name)}" is ready`,
      html: skipped ? skippedEmailHtml(firstName, routine_name) : emailHtml(firstName, routine_name, result_text!),
    }),
    signal: resendTimeoutSignal(),
    });
  } catch (sendErr) {
    // Thrown fetch = unknown outcome (Resend may have accepted): keep
    // the claim rather than risk a duplicate on the next slot.
    console.error("Resend fetch threw", (sendErr as Error).message);
    return new Response(JSON.stringify({ error: "send outcome unknown, claim kept" }), { status: 502 });
  }

  const resData = await res.json().catch(() => null);
  if (!res.ok) {
    console.error("Resend error", resData);
    // Explicit non-ok = known not sent: release only our own claim so
    // the next skipped slot retries instead of waiting out 24h.
    if (claimTs) {
      const { error: relErr } = await supabase.from("user_routines")
        .update({ skipped_email_warned_at: routineSkipReleaseIso(Date.now()) })
        .eq("id", routine_id)
        .eq("skipped_email_warned_at", claimTs);
      if (relErr) console.error("routine-skip claim release failed (cooldown burned)", relErr.message);
    }
    return new Response(JSON.stringify({ error: resData }), { status: 500 });
  }

  return new Response(JSON.stringify({ sent: true, id: resData?.id ?? null }), {
    headers: { "Content-Type": "application/json" },
  });
});
