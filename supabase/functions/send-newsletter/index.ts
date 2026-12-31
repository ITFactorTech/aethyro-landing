// send-newsletter — admin-triggered broadcast of an issue via Resend.
// Auth: header `x-admin-secret` must equal ADMIN_SEND_SECRET. (verify_jwt=false)
// Body: { slug, test_to? }  — test_to sends only to that address.
// Free issue -> newsletter_signups; premium issue -> active subscribers.
// Broadcast claim (2026-12-28 draft): a non-test broadcast atomically
// claims newsletter_issues.broadcast_claimed_at before the first Resend
// chunk, so a double-click/timeout-retry/re-POST gets 409 instead of
// mailing the whole list twice. test_to sends stay unclaimed/repeatable.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { broadcastClaimOutcome, broadcastFailureAction } from "../_shared/broadcast-claim.ts";
import {
  cleanRecipients, MAX_NEWSLETTER_BODY_CHARS, parseNewsletterRequest, SIGNUP_PAGE_SIZE,
  SUBSCRIBER_PAGE_SIZE,
} from "../_shared/newsletter-request.ts";
import { RESEND_BATCH_TIMEOUT_MS, resendTimeoutSignal } from "../_shared/resend.ts";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const RESEND = Deno.env.get("RESEND_API_KEY")!;
const FROM = Deno.env.get("NEWSLETTER_FROM") ?? "Aethyro <onboarding@resend.dev>";
const ADMIN = Deno.env.get("ADMIN_SEND_SECRET")!;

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
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-admin-secret",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function htmlBody(issue: { title: string; body: string; slug: string }) {
  const body = issue.body.split("\n").map((l) => l.trim() === "" ? "<br>" : `<p style="margin:0 0 12px">${esc(l)}</p>`).join("");
  return `<div style="font-family:system-ui,Arial,sans-serif;max-width:600px;margin:0 auto;color:#111;padding:8px">
    <h1 style="font-size:22px">${esc(issue.title)}</h1>${body}
    <hr style="border:none;border-top:1px solid #eee;margin:24px 0"/>
    <p style="font-size:12px;color:#888">The Aethyro Dispatch · <a href="https://aethyro.com/app/newsletter.html">read on the web</a> · <a href="https://aethyro.com">aethyro.com</a></p>
  </div>`;
}

Deno.serve(async (req) => {
  const cors = corsHeadersFor(req);
  const json = (b: unknown, s = 200) =>
    new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.headers.get("x-admin-secret") !== ADMIN) return json({ error: "unauthorized" }, 401);
  try {
    // Bounded body, then validation before any DB/Resend call. A present
    // test_to must be a valid email — "" used to be falsy and fall
    // through to a full-list broadcast.
    const rawBody = await req.text();
    if (rawBody.length > MAX_NEWSLETTER_BODY_CHARS)
      return json({ error: "request body too large" }, 413);
    let parsedBody: unknown;
    try { parsedBody = JSON.parse(rawBody); }
    catch { return json({ error: "invalid JSON" }, 400); }
    const parsed = parseNewsletterRequest(parsedBody);
    if (!parsed.ok) return json({ error: parsed.error }, 400);
    const { slug, testTo } = parsed;
    const { data: issue, error: issueErr } = await admin.from("newsletter_issues")
      .select("slug,title,body,is_premium").eq("slug", slug).maybeSingle();
    if (issueErr) {
      console.error("send-newsletter: issue load failed", issueErr.message);
      return json({ sent: 0, error: "issue load failed" }, 503);
    }
    if (!issue) return json({ error: "issue not found" }, 404);

    // Recipient load fails loud (503, before any claim) instead of
    // masquerading as "no recipients". Both lists are paged: an unpaged
    // select/RPC silently truncates at PostgREST max-rows and the claim
    // would then block the remainder forever.
    let rawRecipients: unknown[] = [];
    if (testTo) rawRecipients = [testTo];
    else if (issue.is_premium) {
      // Page the RPC like signups: unpaged, PostgREST max-rows silently
      // truncates and the claim then blocks the remainder forever. Exact
      // count per page turns a mid-load change or short collect into a
      // loud 503 before any claim, never a silently incomplete list.
      let expected: number | null = null;
      for (let from = 0; ; from += SUBSCRIBER_PAGE_SIZE) {
        const r = await admin.rpc("active_subscriber_emails", {}, { count: "exact" })
          .order("email", { ascending: true })
          .range(from, from + SUBSCRIBER_PAGE_SIZE - 1);
        if (r.error) {
          console.error("send-newsletter: subscriber load failed", r.error.message);
          return json({ sent: 0, error: "recipient load failed" }, 503);
        }
        if (expected === null) expected = r.count ?? null;
        else if (r.count !== expected) {
          console.error("send-newsletter: subscriber total changed mid-load", expected, r.count);
          return json({ sent: 0, error: "recipient load failed" }, 503);
        }
        const page = r.data ?? [];
        rawRecipients.push(...page.map((x: { email: string }) => x.email));
        if (page.length < SUBSCRIBER_PAGE_SIZE) break;
      }
      if (expected !== null && rawRecipients.length !== expected) {
        console.error("send-newsletter: subscriber load incomplete", rawRecipients.length, expected);
        return json({ sent: 0, error: "recipient load failed" }, 503);
      }
    } else {
      // Same exact-count guard as the premium path: a signup added or
      // removed mid-load, or a short collect, must fail loud before the
      // claim, never silently broadcast to an incomplete list that the
      // claim then blocks forever.
      let expected: number | null = null;
      for (let from = 0; ; from += SIGNUP_PAGE_SIZE) {
        const r = await admin.from("newsletter_signups").select("email", { count: "exact" })
          .order("email", { ascending: true })
          .range(from, from + SIGNUP_PAGE_SIZE - 1);
        if (r.error) {
          console.error("send-newsletter: signup load failed", r.error.message);
          return json({ sent: 0, error: "recipient load failed" }, 503);
        }
        if (expected === null) expected = r.count ?? null;
        else if (r.count !== expected) {
          console.error("send-newsletter: signup total changed mid-load", expected, r.count);
          return json({ sent: 0, error: "recipient load failed" }, 503);
        }
        const page = r.data ?? [];
        rawRecipients.push(...page.map((x: { email: string }) => x.email));
        if (page.length < SIGNUP_PAGE_SIZE) break;
      }
      if (expected !== null && rawRecipients.length !== expected) {
        console.error("send-newsletter: signup load incomplete", rawRecipients.length, expected);
        return json({ sent: 0, error: "recipient load failed" }, 503);
      }
    }
    const { recipients, dropped } = cleanRecipients(rawRecipients);
    if (dropped) console.error(`send-newsletter: dropped ${dropped} invalid recipient row(s) for ${slug}`);
    if (!recipients.length) return json({ sent: 0, dropped, note: "no recipients for this issue" });

    // Claim the broadcast before any Resend call (non-test only). Fail
    // closed: a claim error (e.g. migration not yet applied) blocks the
    // broadcast with 503 rather than risking a duplicate.
    let claimTs: string | null = null;
    if (!testTo) {
      claimTs = new Date().toISOString();
      const { data: claimed, error: claimErr } = await admin.from("newsletter_issues")
        .update({ broadcast_claimed_at: claimTs })
        .eq("slug", slug).is("broadcast_claimed_at", null)
        .select("slug");
      const outcome = broadcastClaimOutcome(claimed, claimErr);
      if (outcome === "failed") {
        console.error("send-newsletter: broadcast claim failed, not sending", claimErr?.message);
        return json({ sent: 0, error: "broadcast claim failed" }, 503);
      }
      if (outcome === "already_broadcast")
        return json({ sent: 0, error: "already broadcast or in progress" }, 409);
    }
    const releaseClaim = async () => {
      if (!claimTs) return;
      const { error: relErr } = await admin.from("newsletter_issues")
        .update({ broadcast_claimed_at: null })
        .eq("slug", slug).eq("broadcast_claimed_at", claimTs);
      if (relErr) console.error("send-newsletter: broadcast claim release failed (broadcast blocked until manual clear)", relErr.message);
    };

    const html = htmlBody(issue);
    let sent = 0;
    for (let i = 0; i < recipients.length; i += 100) {
      const chunk = recipients.slice(i, i + 100).map((to) => ({ from: FROM, to: [to], subject: issue.title, html }));
      const res = await fetch("https://api.resend.com/emails/batch", {
        method: "POST",
        headers: { Authorization: `Bearer ${RESEND}`, "Content-Type": "application/json" },
        body: JSON.stringify(chunk),
        signal: resendTimeoutSignal(RESEND_BATCH_TIMEOUT_MS),
      });
      if (!res.ok) {
        // Release only if nothing landed (retryable); a partial send
        // keeps the claim so a retry can't duplicate sent chunks.
        const action = broadcastFailureAction(sent);
        if (action === "release") await releaseClaim();
        return json({
          sent,
          error: "resend: " + (await res.text()),
          ...(action === "keep" ? { note: "partial broadcast; claim retained, reconcile manually before any re-send" } : {}),
        }, 502);
      }
      sent += chunk.length;
    }
    if (claimTs) {
      // Best-effort completion stamp; the claim alone already blocks a
      // re-broadcast even if this write fails.
      const { error: stampErr } = await admin.from("newsletter_issues")
        .update({ broadcast_sent_at: new Date().toISOString(), broadcast_recipients: recipients.length })
        .eq("slug", slug).eq("broadcast_claimed_at", claimTs);
      if (stampErr) console.error("send-newsletter: sent stamp failed (claim still blocks re-send)", stampErr.message);
    }
    return json({ sent, recipients: recipients.length, dropped, premium: issue.is_premium });
  } catch (e) {
    console.error("send-newsletter: unhandled error (claim retained if held)", e);
    return json({ error: "internal error" }, 500);
  }
});
