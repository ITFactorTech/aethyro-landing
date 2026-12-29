// send-welcome-email v2 — fixed 2026-10-05: the day-5 "reengagement" gate
// queried messages.user_id, a column that doesn't exist (see CLAUDE.md's
// schema gotchas); the error was silently discarded, leaving the
// zero-messages check permanently true. Now scopes through conversations
// like every other per-user messages query in this codebase, and fails
// closed (skips the send) on an unexpected lookup error.
// v3 — 2026-10-08: the day-2 "engagement" email is now personalized with
// the user's earliest real conversation (title + a deep link back into it
// via chat.html's existing `?c=<id>` handling) when one exists with a
// usable title, falling back to the original generic copy otherwise. See
// `engagementHtml()`. Prompted by a real data finding: of 46 users, only 3
// ever returned on a second day.
// v4 — 2026-11-03: added a day-6 "winback" type for users who DID send
// messages on signup day but never came back on a later day (the real
// retention leak: ~50% activation, 11 users ever returned). Unlike the other
// types it ignores the caller's `email` and re-derives everything from
// `user_id` server-side, and re-checks eligibility before sending, so a
// direct call (verify_jwt=false) can at most trigger the one legitimate,
// one-time email for a genuinely eligible user. See winbackHtml().
// v5 — 2026-11-02 (site-guardian sweep; shipped via PR after CI redeployed
// main over the first, out-of-band v42 deploy of this same fix): `drip-engagement`'s cron job fires
// one `net.http_post` per eligible user in one SQL statement, which pg_net
// dispatches near-simultaneously (confirmed live: 71 of ~85 calls in a
// single 10-second window all failed with a real Resend 429 at
// 2026-11-02's sweep). Resend's account-wide limit is 10 req/sec; this
// project's growing daily cohort routinely exceeds it. Not a permanent
// loss on its own (email_drip_state is only written on success, so a
// failed send retries the next day) but a compounding backlog as signups
// grow -- 93 users were stuck with engagement_sent_at still null at the
// time this was found. Fixed with a bounded retry+backoff in sendEmail()
// for the 429 case specifically, honoring Resend's own Retry-After header
// when present. This doesn't touch the cron dispatch itself -- it makes
// each individual edge-function invocation resilient to the burst instead.
// v6 — 2026-11-14: farm-account guard. The welcome / day-2 / day-5 / day-6 mails
// were sent to every address the trigger or cron handed us, including the
// scripted-signup clusters (`fldubai.com` and friends): 55 mails in ~46h to
// zero-balance blocked-domain accounts by the 11-12 count, and the copy told them
// they had free credits they never received. They also cost sender reputation
// (the 7.2% bounce rate in the 11-05 Resend numbers). `skipReason()` now skips
// welcome / engagement / reengagement / winback when the address's domain is on
// `bonus_blocked_domains`, when the account never received a `signup_bonus`
// ledger row (the bonus rule and this rule then agree by construction), and, for
// engagement / reengagement, when the pooled balance is <= 0 (the copy says
// credits are waiting). A skipped engagement / reengagement / winback is STAMPED
// in `email_drip_state` so the daily cron never re-selects that account (the
// 2026-10-27 unbounded-requery lesson); a skipped welcome is not stamped (it is
// fired once per signup). A skip answers exactly like a send (`{ok:true,type}`),
// so the function is not a blocklist oracle; the reason goes to the log, never
// the address. A lookup failure answers 503 and sends nothing.
// Called by a Postgres trigger (via pg_net) when a new row appears in auth.users.
// Sends a 3-step drip:
//   day 0 — welcome + starter prompts
//   day 2 — engagement nudge (checked by the daily run-routines job)
//   day 5 — re-engagement if user has sent zero messages
//
// Env vars required: RESEND_API_KEY, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2?target=deno";
import { dripStampCol, claimOutcome } from "../_shared/drip-claim.ts";
import { resendTimeoutSignal } from "../_shared/resend.ts";

// CORS locked to aethyro.com (+ preview subdomains); was a bare "*". See
// chat/index.ts v48's comment for the rationale.
const ALLOWED_ORIGINS = ["https://aethyro.com", "https://www.aethyro.com"];
const PREVIEW_ORIGIN_RE = /^https:\/\/[a-z0-9-]+-aethyro-landing\.[a-z0-9-]+\.workers\.dev$/;
function corsHeadersFor(req: Request) {
  const origin = req.headers.get("Origin") || "";
  const allowOrigin = ALLOWED_ORIGINS.includes(origin) || PREVIEW_ORIGIN_RE.test(origin)
    ? origin
    : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Vary": "Origin",
  };
}

const RESEND_KEY = Deno.env.get("RESEND_API_KEY")!;
const FROM = "Aethyro <hello@aethyro.com>";
const BASE_URL = "https://aethyro.com";

// Retries only on 429 (rate limit) -- any other error fails immediately,
// unchanged from before. Honors Resend's own Retry-After header (seconds)
// when present (each sleep capped at MAX_RETRY_AFTER_MS so a large header can't
// hold the invocation past the edge wall-clock limit -- worst case with the cap
// is ~25s; a killed run sends nothing and the daily cron retries); otherwise
// backs off 500ms * 2^attempt, capped at 3s (worst case across all retries
// ~9.5s there), comfortably enough to drain a burst against Resend's real
// 10 req/sec account limit.
const MAX_RESEND_RETRIES = 5;
const MAX_RETRY_AFTER_MS = 5000;
async function sendEmail(to: string, subject: string, html: string) {
  for (let attempt = 0; attempt <= MAX_RESEND_RETRIES; attempt++) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${RESEND_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from: FROM, to, subject, html }),
      signal: resendTimeoutSignal(),
    });
    if (res.ok) return res.json();
    if (res.status === 429 && attempt < MAX_RESEND_RETRIES) {
      await res.text(); // drain body before retrying
      const retryAfterHeader = res.headers.get("Retry-After");
      const retryAfterMs = retryAfterHeader ? parseFloat(retryAfterHeader) * 1000 : NaN;
      const backoffMs = Number.isFinite(retryAfterMs) && retryAfterMs > 0
        ? Math.min(retryAfterMs, MAX_RETRY_AFTER_MS)
        : Math.min(3000, 500 * 2 ** attempt);
      await new Promise((r) => setTimeout(r, backoffMs));
      continue;
    }
    const err = await res.text();
    throw new Error(`Resend error ${res.status}: ${err}`);
  }
  // Unreachable (the loop above always returns or throws), but keeps TS happy.
  throw new Error("sendEmail: exhausted retries");
}

function welcomeHtml(email: string): string {
  return `<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"/></head>
<body style="margin:0;padding:0;background:#0a0a0a;font-family:'Helvetica Neue',sans-serif;color:#f0f0f0">
<div style="max-width:560px;margin:0 auto;padding:40px 24px">
  <div style="font-size:1.1rem;font-weight:700;margin-bottom:32px">
    <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#ff4d00;margin-right:6px;vertical-align:middle"></span>
    Aethyro
  </div>
  <h1 style="font-size:1.6rem;font-weight:800;margin:0 0 12px;line-height:1.2">Welcome — you're in.</h1>
  <p style="color:#a0a0a0;line-height:1.65;margin:0 0 24px">
    Your account is ready with <strong style="color:#f0f0f0">100 free credits</strong>.
    Each message costs 1–5 credits depending on length, so you have plenty to explore.
  </p>

  <p style="font-size:.85rem;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:#666;margin:0 0 10px">
    Try these to get started
  </p>
  <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:28px">
    ${[
      "Explain quantum entanglement like I'm 10",
      "Write a Python script that monitors a website for changes",
      "Summarize this article and extract the 3 key takeaways",
      "Draft a cold email for my SaaS product",
    ].map(p => `
    <a href="${BASE_URL}/app/chat.html" style="display:block;padding:10px 14px;background:#161616;border:1px solid #2a2a2a;border-radius:8px;color:#f0f0f0;text-decoration:none;font-size:.85rem;line-height:1.4">
      "${p}"
    </a>`).join("")}
  </div>

  <a href="${BASE_URL}/app/chat.html" style="display:inline-block;padding:12px 28px;background:#ff4d00;color:#fff;font-weight:700;border-radius:8px;text-decoration:none;font-size:.9rem;margin-bottom:28px">
    Start chatting →
  </a>

  <hr style="border:none;border-top:1px solid #222;margin:28px 0"/>
  <p style="font-size:.78rem;color:#555;line-height:1.6">
    You're receiving this because you signed up for Aethyro Cloud.<br/>
    Questions? Reply to this email — we read every one.
  </p>
</div>
</body>
</html>`;
}

// Minimal HTML-escaping for a value interpolated into an email template.
// `conversations.title` is AI-generated (chat.html's `aiTitle`, ~line 1749)
// and normally a short plain string, but it's still untrusted user-session
// data -- escape it rather than assume it's safe to drop into markup raw.
function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Personalized (title + conversationId both present, title non-empty): a
// direct line naming the user's own first conversation, CTA deep-links
// straight back into it via chat.html's existing `?c=<id>` handling
// (confirmed live: chat.html already reads `?c=` via URLSearchParams and
// calls loadConversation() with it -- no new deep-link mechanism needed).
// Otherwise (no conversation yet, null/empty title, or the caller's lookup
// errored): exact original generic copy, unchanged. Fail closed/generic --
// never guess or fabricate a topic the user didn't actually ask about.
function engagementHtml(ctx?: { title?: string | null; conversationId?: string | null }): string {
  const title = ctx?.title;
  const conversationId = ctx?.conversationId;
  if (title && conversationId) {
    const ctaUrl = `${BASE_URL}/app/chat.html?c=${encodeURIComponent(conversationId)}`;
    return `<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"/></head>
<body style="margin:0;padding:0;background:#0a0a0a;font-family:'Helvetica Neue',sans-serif;color:#f0f0f0">
<div style="max-width:560px;margin:0 auto;padding:40px 24px">
  <div style="font-size:1.1rem;font-weight:700;margin-bottom:32px">
    <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#ff4d00;margin-right:6px;vertical-align:middle"></span>
    Aethyro
  </div>
  <h1 style="font-size:1.5rem;font-weight:800;margin:0 0 12px">Pick up where you left off</h1>
  <p style="color:#a0a0a0;line-height:1.65;margin:0 0 24px">
    You were asking about <strong style="color:#f0f0f0">${escapeHtml(title)}</strong> — want to pick that back up?
  </p>
  <a href="${ctaUrl}" style="display:inline-block;padding:12px 28px;background:#ff4d00;color:#fff;font-weight:700;border-radius:8px;text-decoration:none;font-size:.9rem">
    Continue the conversation →
  </a>
  <hr style="border:none;border-top:1px solid #222;margin:28px 0"/>
  <p style="font-size:.78rem;color:#555">Reply any time — we'd love to hear what you're working on.</p>
</div>
</body>
</html>`;
  }
  return `<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"/></head>
<body style="margin:0;padding:0;background:#0a0a0a;font-family:'Helvetica Neue',sans-serif;color:#f0f0f0">
<div style="max-width:560px;margin:0 auto;padding:40px 24px">
  <div style="font-size:1.1rem;font-weight:700;margin-bottom:32px">
    <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#ff4d00;margin-right:6px;vertical-align:middle"></span>
    Aethyro
  </div>
  <h1 style="font-size:1.5rem;font-weight:800;margin:0 0 12px">A few things Aethyro does really well</h1>
  <p style="color:#a0a0a0;line-height:1.65;margin:0 0 24px">
    You've got credits ready to use. Here are the use cases where Claude Opus 5.5 shines most:
  </p>
  <ul style="color:#a0a0a0;line-height:1.8;padding-left:1.4rem;margin:0 0 24px">
    <li><strong style="color:#f0f0f0">Long documents</strong> — paste an entire PDF, contract, or report and ask questions</li>
    <li><strong style="color:#f0f0f0">Code review</strong> — share a function or PR diff and get expert feedback</li>
    <li><strong style="color:#f0f0f0">Reasoning chains</strong> — multi-step analysis that GPT-4 struggles with</li>
    <li><strong style="color:#f0f0f0">Writing</strong> — drafts that sound human, not AI-generated</li>
  </ul>
  <a href="${BASE_URL}/app/chat.html" style="display:inline-block;padding:12px 28px;background:#ff4d00;color:#fff;font-weight:700;border-radius:8px;text-decoration:none;font-size:.9rem">
    Open Aethyro →
  </a>
  <hr style="border:none;border-top:1px solid #222;margin:28px 0"/>
  <p style="font-size:.78rem;color:#555">Reply any time — we'd love to hear what you're working on.</p>
</div>
</body>
</html>`;
}

function reengagementHtml(): string {
  return `<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"/></head>
<body style="margin:0;padding:0;background:#0a0a0a;font-family:'Helvetica Neue',sans-serif;color:#f0f0f0">
<div style="max-width:560px;margin:0 auto;padding:40px 24px">
  <div style="font-size:1.1rem;font-weight:700;margin-bottom:32px">
    <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#ff4d00;margin-right:6px;vertical-align:middle"></span>
    Aethyro
  </div>
  <h1 style="font-size:1.5rem;font-weight:800;margin:0 0 12px">Your 100 credits are still waiting</h1>
  <p style="color:#a0a0a0;line-height:1.65;margin:0 0 24px">
    You haven't sent a message yet — that's okay. Sometimes it helps to have a specific task in mind.
  </p>
  <p style="color:#a0a0a0;line-height:1.65;margin:0 0 24px">
    <strong style="color:#f0f0f0">One idea:</strong> paste something you're currently working on — a draft email, a block of code, a document — and ask Aethyro to improve it. Takes 30 seconds.
  </p>
  <a href="${BASE_URL}/app/chat.html" style="display:inline-block;padding:12px 28px;background:#ff4d00;color:#fff;font-weight:700;border-radius:8px;text-decoration:none;font-size:.9rem;margin-bottom:28px">
    Try it now →
  </a>
  <hr style="border:none;border-top:1px solid #222;margin:28px 0"/>
  <p style="font-size:.78rem;color:#555">Credits never expire. No pressure — we just want you to get value from Aethyro.</p>
</div>
</body>
</html>`;
}

function winbackHtml(ctx: { title?: string | null; conversationId?: string | null; balance?: number | null }): string {
  const ctaUrl = ctx.title && ctx.conversationId
    ? `${BASE_URL}/app/chat.html?c=${encodeURIComponent(ctx.conversationId)}`
    : `${BASE_URL}/app/chat.html`;
  const opener = ctx.title
    ? `A few days ago you asked Aethyro about <strong style="color:#f0f0f0">${escapeHtml(ctx.title)}</strong>. That conversation is saved and ready to continue.`
    : `Your earlier conversations are saved and ready to continue.`;
  const balanceLine = typeof ctx.balance === "number" && ctx.balance >= 20
    ? `<p style="color:#a0a0a0;line-height:1.65;margin:0 0 24px">You still have <strong style="color:#f0f0f0">${ctx.balance} credits</strong>. They never expire.</p>`
    : "";
  return `<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"/></head>
<body style="margin:0;padding:0;background:#0a0a0a;font-family:'Helvetica Neue',sans-serif;color:#f0f0f0">
<div style="max-width:560px;margin:0 auto;padding:40px 24px">
  <div style="font-size:1.1rem;font-weight:700;margin-bottom:32px">
    <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#ff4d00;margin-right:6px;vertical-align:middle"></span>
    Aethyro
  </div>
  <h1 style="font-size:1.5rem;font-weight:800;margin:0 0 12px">Want to take it one step further?</h1>
  <p style="color:#a0a0a0;line-height:1.65;margin:0 0 16px">${opener}</p>
  ${balanceLine}
  <a href="${ctaUrl}" style="display:inline-block;padding:12px 28px;background:#ff4d00;color:#fff;font-weight:700;border-radius:8px;text-decoration:none;font-size:.9rem;margin-bottom:28px">
    Continue where you left off →
  </a>
  <p style="color:#a0a0a0;line-height:1.65;margin:0 0 8px"><strong style="color:#f0f0f0">Or let Aethyro come to you.</strong> Set up a Routine and it runs a prompt on a schedule and emails you the result, for example:</p>
  <ul style="color:#a0a0a0;line-height:1.8;padding-left:1.4rem;margin:0 0 24px">
    <li>"Every Monday, give me a prioritized plan for the week"</li>
    <li>"Each morning, summarize the top news in my industry"</li>
  </ul>
  <a href="${BASE_URL}/app/chat.html" style="color:#ff4d00;font-weight:700;text-decoration:none;font-size:.9rem">Set up a Routine (Intelligence → Routines) →</a>
  <hr style="border:none;border-top:1px solid #222;margin:28px 0"/>
  <p style="font-size:.78rem;color:#555">This is the last check-in email we'll send. Reply any time and tell us what would make Aethyro more useful.</p>
</div>
</body>
</html>`;
}


// ── Farm-account guard ───────────────────────────────────────────────────────
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export type SkipReason = "blocked_domain" | "no_signup_bonus" | "unknown_user" | "out_of_credits";

// Returns why this mail must not go out, or null to send. THROWS on any lookup
// failure (the caller answers 503 and sends nothing): a mail lost to a database
// blip is cheaper than a mail to a farm address or to an account with no credits.
export async function skipReason(
  supabase: any,
  userId: string,
  email: string,
  needsBalance: boolean,
): Promise<SkipReason | null> {
  if (!UUID_RE.test(String(userId || ""))) return "unknown_user";
  const domain = String(email || "").trim().toLowerCase().split("@").pop() || "";
  const { data: blocked, error: domErr } = await supabase
    .from("bonus_blocked_domains").select("domain").eq("domain", domain).maybeSingle();
  if (domErr) throw new Error("domain lookup failed: " + domErr.message);
  if (blocked) return "blocked_domain";
  const { count, error: bonusErr } = await supabase
    .from("credit_ledger").select("id", { count: "exact", head: true })
    .eq("user_id", userId).eq("reason", "signup_bonus");
  if (bonusErr) throw new Error("bonus lookup failed: " + bonusErr.message);
  if ((count || 0) === 0) return "no_signup_bonus";
  if (needsBalance) {
    // Team-pool aware; get_credit_balance coalesces to 0, so a non-number can
    // only mean the RPC itself failed.
    const { data: balance, error: balErr } = await supabase.rpc("get_credit_balance", { p_user_id: userId });
    if (balErr || typeof balance !== "number") {
      throw new Error("balance lookup failed: " + (balErr?.message ?? "non-numeric result"));
    }
    if (balance <= 0) return "out_of_credits";
  }
  return null;
}

serve(async (req) => {
  const CORS = corsHeadersFor(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });

  try {
    const body = await req.json();
    // Called directly: { type: "welcome"|"engagement"|"reengagement", user_id, email }
    // Also called by Auth hook trigger: { type: "INSERT", record: { id, email } }
    let userId: string, email: string, emailType: string;

    if (body.record) {
      // Auth hook format
      userId = body.record.id;
      email = body.record.email;
      emailType = "welcome";
    } else {
      userId = body.user_id;
      email = body.email;
      emailType = body.type || "welcome";
    }

    if (!email && !userId && emailType !== "winback") return new Response(JSON.stringify({ error: "no email" }), { status: 400, headers: { ...CORS, "Content-Type": "application/json" } });

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // v7 (2026-12-28 draft): recipient is derived from user_id, never the
    // caller. skipReason never checked the caller's email belonged to
    // user_id, so any account holder could mail arbitrary addresses from
    // hello@aethyro.com repeatedly (stamp was written after, never read).
    // Now: derive address like winback, then atomically CLAIM the drip
    // stamp before sending; already-claimed answers like a send.
    let claimCol: string | null = null;
    let claimTs = "";
    if (emailType === "welcome" || emailType === "engagement" || emailType === "reengagement") {
      if (!UUID_RE.test(String(userId || ""))) {
        return new Response(JSON.stringify({ ok: true, type: emailType }), { headers: { ...CORS, "Content-Type": "application/json" } });
      }
      const { data: ownerRes, error: ownerErr } = await supabase.auth.admin.getUserById(userId);
      if (ownerErr || !ownerRes?.user?.email) {
        console.error("send-welcome-email: recipient lookup failed, sending nothing");
        return new Response(JSON.stringify({ error: "temporarily unavailable" }), { status: 503, headers: { ...CORS, "Content-Type": "application/json" } });
      }
      email = ownerRes.user.email;
    }
    // Farm-account guard (see v6 note). winback derives its own address below and
    // runs the same check there.
    if (emailType === "welcome" || emailType === "engagement" || emailType === "reengagement") {
      let why: SkipReason | null;
      try {
        why = await skipReason(supabase, userId, email, emailType !== "welcome");
      } catch (guardErr) {
        console.error("send-welcome-email: guard lookup failed, sending nothing:", guardErr instanceof Error ? guardErr.message : String(guardErr));
        return new Response(JSON.stringify({ error: "temporarily unavailable" }), { status: 503, headers: { ...CORS, "Content-Type": "application/json" } });
      }
      if (why) {
        console.log(`send-welcome-email: skipped ${emailType} for ${userId} (${why})`);
        const stampCol = emailType === "engagement" ? "engagement_sent_at" : emailType === "reengagement" ? "reengagement_sent_at" : null;
        if (stampCol && UUID_RE.test(String(userId))) {
          const { error: stampErr } = await supabase.from("email_drip_state").upsert({
            user_id: userId,
            [stampCol]: new Date().toISOString(),
          }, { onConflict: "user_id" });
          if (stampErr) console.error("send-welcome-email: skip stamp failed", stampErr.message);
        }
        // Same body as a real send: a skip must not be distinguishable from outside.
        return new Response(JSON.stringify({ ok: true, type: emailType }), { headers: { ...CORS, "Content-Type": "application/json" } });
      }
    }

    claimCol = dripStampCol(emailType);
    if (claimCol) {
      const { error: seedErr } = await supabase.from("email_drip_state").upsert(
        { user_id: userId }, { onConflict: "user_id", ignoreDuplicates: true });
      if (seedErr) console.error("send-welcome-email: drip row seed failed", seedErr.message);
      claimTs = new Date().toISOString();
      const { data: claimed, error: claimErr } = await supabase.from("email_drip_state")
        .update({ [claimCol]: claimTs }).eq("user_id", userId).is(claimCol, null).select("user_id");
      const outcome = claimOutcome(claimed, claimErr);
      if (outcome === "failed") {
        console.error("send-welcome-email: drip claim failed, sending nothing", claimErr?.message);
        return new Response(JSON.stringify({ error: "temporarily unavailable" }), { status: 503, headers: { ...CORS, "Content-Type": "application/json" } });
      }
      if (outcome === "already_sent") {
        return new Response(JSON.stringify({ ok: true, type: emailType }), { headers: { ...CORS, "Content-Type": "application/json" } });
      }
    }
    try {
    if (emailType === "welcome") {
      await sendEmail(email, "Welcome to Aethyro — you have 100 free credits", welcomeHtml(email));
    } else if (emailType === "engagement") {
      // Personalize with the user's earliest real conversation when it has
      // a usable title, so the day-2 nudge references what they actually
      // asked about instead of generic copy (Oracle's finding: only 3 of 46
      // users ever returned a second day). Fail closed to the original
      // generic copy on no conversation, a null/empty title, or any lookup
      // error -- never guess at a topic.
      let engagementCtx: { title?: string | null; conversationId?: string | null } = {};
      try {
        const { data: firstConvo, error: convoErr } = await supabase
          .from("conversations")
          .select("id,title")
          .eq("user_id", userId)
          .order("created_at", { ascending: true })
          .limit(1);
        if (convoErr) {
          console.error("send-welcome-email: engagement conversation lookup failed", convoErr.message);
        } else if (firstConvo && firstConvo.length > 0 && firstConvo[0].title) {
          engagementCtx = { title: firstConvo[0].title, conversationId: firstConvo[0].id };
        }
      } catch (lookupErr) {
        console.error("send-welcome-email: engagement conversation lookup threw", lookupErr);
      }
      await sendEmail(email, "A few things Aethyro does really well", engagementHtml(engagementCtx));
    } else if (emailType === "reengagement") {
      // Only send if the user has genuinely sent zero real messages.
      // `messages` has no user_id column (see CLAUDE.md's schema gotchas) --
      // the original `.eq("user_id", userId)` queried a column that doesn't
      // exist, which PostgREST rejects with 42703; the destructured
      // `{ count }` silently discarded that error, leaving count null and
      // `(count || 0) === 0` permanently true. That meant this email has
      // been sent to every day-5 candidate unconditionally, not just
      // genuinely silent ones -- it just hadn't been caught live yet
      // because every real candidate so far also happened to have zero
      // messages. Scope through conversations like every other per-user
      // messages query in this codebase, and fail closed (skip the send)
      // on an unexpected error rather than risk telling an active user
      // their credits are "still waiting".
      let hasMessages = true;
      // Existence only, via the messages->conversations FK inner join:
      // selecting every conversation id first truncates at PostgREST
      // max-rows for heavy users, hiding their messages and mailing an
      // active user as if silent (and the .in() URL grows unbounded).
      const { data: anyMsg, error: msgErr } = await supabase
        .from("messages")
        .select("id,conversations!inner(user_id)")
        .eq("conversations.user_id", userId)
        .limit(1);
      if (msgErr) {
        console.error("send-welcome-email: message lookup failed", msgErr.message);
      } else {
        hasMessages = (anyMsg || []).length > 0;
      }
      if (!hasMessages) {
        await sendEmail(email, "Your 100 Aethyro credits are still waiting", reengagementHtml());
      }
    } else if (emailType === "winback") {
      // Never trust the caller's email for this type: derive it from user_id.
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(userId || ""))) {
        return new Response(JSON.stringify({ error: "invalid user_id" }), { status: 400, headers: { ...CORS, "Content-Type": "application/json" } });
      }
      const { data: userRes, error: userErr } = await supabase.auth.admin.getUserById(userId);
      if (userErr || !userRes?.user?.email) {
        return new Response(JSON.stringify({ ok: false, skipped: "unknown user" }), { headers: { ...CORS, "Content-Type": "application/json" } });
      }
      const user = userRes.user;
      let wbWhy: SkipReason | null;
      try {
        wbWhy = await skipReason(supabase, userId, user.email!, false);
      } catch (guardErr) {
        console.error("send-welcome-email: winback guard lookup failed, sending nothing:", guardErr instanceof Error ? guardErr.message : String(guardErr));
        return new Response(JSON.stringify({ error: "temporarily unavailable" }), { status: 503, headers: { ...CORS, "Content-Type": "application/json" } });
      }
      if (wbWhy) {
        console.log(`send-welcome-email: skipped winback for ${userId} (${wbWhy})`);
        const { error: wbStampErr } = await supabase.from("email_drip_state").upsert({
          user_id: userId,
          winback_sent_at: new Date().toISOString(),
        }, { onConflict: "user_id" });
        if (wbStampErr) console.error("send-welcome-email: winback skip stamp failed", wbStampErr.message);
        return new Response(JSON.stringify({ ok: true, type: emailType, sent: false }), { headers: { ...CORS, "Content-Type": "application/json" } });
      }
      const signupMs = new Date(user.created_at).getTime();
      const ageDays = (Date.now() - signupMs) / 86400000;

      const { data: drip, error: dripErr } = await supabase.from("email_drip_state")
        .select("winback_sent_at").eq("user_id", userId).maybeSingle();
      if (dripErr) {
        // drip=null would read as never-won-back; fail closed like the guard.
        console.error("send-welcome-email: winback drip lookup failed, sending nothing", dripErr.message);
        return new Response(JSON.stringify({ error: "temporarily unavailable" }), { status: 503, headers: { ...CORS, "Content-Type": "application/json" } });
      }

      // Eligibility, fail closed on any lookup error: 6-30 days old, not yet
      // won back, sent >=1 message, and no message on any later day.
      let eligible = !drip?.winback_sent_at && ageDays >= 6 && ageDays <= 30;
      let ctx: { title?: string | null; conversationId?: string | null; balance?: number | null } = {};
      if (eligible) {
        // Bounded existence checks only: the old select-every-conversation
        // + .in(ids) count truncated at PostgREST max-rows, so a heavy
        // user's later-day return could be invisible and they'd still get
        // winback. Inner join scopes messages to this user server-side.
        const { data: anyConvo, error: convErr } = await supabase
          .from("conversations").select("id")
          .eq("user_id", userId).limit(1);
        if (convErr) console.error("send-welcome-email: winback conversation lookup failed", convErr.message);
        if (convErr || !anyConvo || anyConvo.length === 0) {
          eligible = false;
        } else {
          const returnedCutoff = new Date(signupMs + 86400000).toISOString();
          const { data: later, error: laterErr } = await supabase.from("messages")
            .select("id,conversations!inner(user_id)")
            .eq("conversations.user_id", userId)
            .eq("role", "user").gte("created_at", returnedCutoff).limit(1);
          if (laterErr) console.error("send-welcome-email: winback later-message lookup failed", laterErr.message);
          if (laterErr || (later || []).length > 0) eligible = false;
          const { data: titledRows } = await supabase
            .from("conversations").select("id,title")
            .eq("user_id", userId).not("title", "is", null).neq("title", "")
            .order("updated_at", { ascending: false }).limit(1);
          const titled = titledRows?.[0];
          if (titled?.title) ctx = { title: titled.title, conversationId: titled.id };
        }
      }
      if (eligible) {
        // Personal balance only; team members draw from a pooled balance this
        // sum doesn't reflect, so omit the line for them rather than misstate it.
        try {
          const { data: prof } = await supabase.from("profiles").select("team_id").eq("id", userId).maybeSingle();
          if (!prof?.team_id) {
            // Canonical RPC, not a JS sum over every ledger row: PostgREST
            // max-rows would silently truncate that scan and misstate the
            // balance, and the RPC's personal-row semantics match the
            // engagement path above.
            const { data: balance, error: balErr } = await supabase.rpc("get_credit_balance", { p_user_id: userId });
            if (!balErr && typeof balance === "number") ctx.balance = balance;
          }
        } catch (_) { /* balance line is optional */ }
        await sendEmail(user.email!, "Pick up where you left off on Aethyro", winbackHtml(ctx));
      }
      // Stamp either way so the daily cron never re-selects this user (the
      // drip-reengagement requery bug fixed 2026-10-27).
      if (!drip?.winback_sent_at) {
        const { error: stampErr } = await supabase.from("email_drip_state").upsert({
          user_id: userId,
          winback_sent_at: new Date().toISOString(),
        }, { onConflict: "user_id" });
        if (stampErr) console.error("send-welcome-email: winback stamp failed (cron will re-select)", stampErr.message);
      }
      return new Response(JSON.stringify({ ok: true, type: emailType, sent: eligible }), {
        headers: { ...CORS, "Content-Type": "application/json" },
      });
    }

    } catch (sendErr) {
      // Release only our own claim so the cron can retry; a stamp someone
      // else set (different ts) is untouched.
      if (claimCol && claimTs) {
        const { error: relErr } = await supabase.from("email_drip_state")
          .update({ [claimCol]: null }).eq("user_id", userId).eq(claimCol, claimTs);
        if (relErr) console.error("send-welcome-email: drip claim release failed", relErr.message);
      }
      throw sendErr;
    }
    return new Response(JSON.stringify({ ok: true, type: emailType }), {
      headers: { ...CORS, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error(err);
    return new Response(JSON.stringify({ error: "internal error" }), {
      status: 500,
      headers: { ...CORS, "Content-Type": "application/json" },
    });
  }
});
