import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2?target=deno";
import { completeFreeTier } from "../_shared/llm.ts";
import { clientIpBucket } from "../_shared/trial-limit.ts";

// Public, unauthenticated preview endpoint for the homepage inline try-box
// and chat.html's anonymous trial mode. Gated solely by a per-IP daily
// counter (3 messages/day) — no Turnstile token required.
//
// v18 (2026-11-15) — the preview now runs the free-tier failsafe chain
// (completeFreeTier: OpenAI Terra -> Luna -> Anthropic Haiku) instead of
// the Opus-tier failover (completeWithFailover: Claude Opus -> OpenAI Sol).
// Why: Anthropic has been out of credits since 2026-11-07 and the trial
// box failed silently on every live check since 2026-11-09 (Nov 9 and
// Nov 15), while signed-in free chat — which already runs this chain —
// answers fine. Same short-preview behavior, same per-IP 3/day gate;
// the preview is free, so it is served at the free (Haiku) rate like
// every other free reply. No explicit model choice here (this endpoint
// has never had a model picker).

const ANTHROPIC_API_KEY = Deno.env.get("ANTHROPIC_API_KEY")!;
const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY"); // optional -- undefined just means no fallback available
const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
);

// Haiku model id — the last-resort step of the free-tier chain. Must match
// chat/index.ts MODEL_MAP.haiku; the Opus id this endpoint used before v18
// ("claude-opus-5") was also stale against MODEL_MAP.opus ("claude-opus-5-5").
const ANTHROPIC_MODEL = "claude-haiku-4-5-20251001";
const MAX_TOKENS = 400;
const DAILY_LIMIT_PER_IP = 3;
// Global daily ceiling across all IPs (2026-12-28 draft): per-IP
// alone cannot bound IP rotation. Counted via the same
// increment_trial_usage RPC under a sentinel ip (text column, no
// migration). Draft policy number -- tune at deploy.
const DAILY_LIMIT_GLOBAL = 300;
const GLOBAL_BUCKET = "__global__";
const MAX_BODY_BYTES = 8192;
const MAX_MESSAGE_LEN = 600;

const SYSTEM_PROMPT = `You are Aethyro, a private AI assistant that helps with code, research, writing, strategy, and everyday problem-solving. This is a free, unauthenticated preview embedded on the homepage — keep answers short and concrete (a few sentences, or a short code snippet), and if the question deserves a longer answer, give the most useful short version and mention that signing up unlocks full-length, ongoing conversations.`;

// CORS locked to aethyro.com (+ preview subdomains); was a bare "*". See
// chat/index.ts v48's comment for the rationale. This endpoint is only
// ever called from the homepage inline try-box and chat.html's anonymous
// trial mode, both aethyro.com pages, so this doesn't change its real
// usage pattern.
const ALLOWED_ORIGINS = ["https://aethyro.com", "https://www.aethyro.com"];
const PREVIEW_ORIGIN_RE = /^https:\/\/[a-z0-9-]+-aethyro-landing\.[a-z0-9-]+\.workers\.dev$/;
function corsHeadersFor(req: Request) {
  const origin = req.headers.get("Origin") || "";
  const allowOrigin = ALLOWED_ORIGINS.includes(origin) || PREVIEW_ORIGIN_RE.test(origin)
    ? origin
    : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Headers": "apikey, content-type",
    "Vary": "Origin",
  };
}

const USAGE_MARK = "\u0000";

// Bucket = LAST x-forwarded-for entry (proxy-appended), IPv6
// folded to /64, unparseable -> shared "unknown". The old
// first-entry key was client-supplied and rotatable per request,
// so the 3/day gate bounded nothing. See _shared/trial-limit.ts.
function getClientIp(req: Request): string {
  return clientIpBucket(req.headers.get("x-forwarded-for"));
}

serve(async (req) => {
  const CORS = corsHeadersFor(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST")
    return new Response(JSON.stringify({ error: "method not allowed" }), { status: 405, headers: CORS });
  if (Number(req.headers.get("content-length") || 0) > MAX_BODY_BYTES)
    return new Response(JSON.stringify({ error: "body too large" }), { status: 413, headers: CORS });

  let body: { message?: string };
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: "invalid JSON body" }), { status: 400, headers: CORS });
  }

  const message = (typeof body.message === "string" ? body.message : "").trim().slice(0, MAX_MESSAGE_LEN);
  if (!message) return new Response(JSON.stringify({ error: "message is required" }), { status: 400, headers: CORS });

  const ip = getClientIp(req);
  const today = new Date().toISOString().slice(0, 10);

  const { data: newCount, error: rpcErr } = await supabase.rpc("increment_trial_usage", {
    p_ip: ip,
    p_day: today,
  });
  if (rpcErr) {
    // Log the detail, return generic: this caller is unauthenticated
    // (2026-12-29 draft).
    console.error("trial-chat: per-IP usage increment failed", rpcErr.message);
    return new Response(JSON.stringify({ error: "temporarily unavailable" }), { status: 500, headers: CORS });
  }

  if ((newCount as number) > DAILY_LIMIT_PER_IP) {
    return new Response(
      JSON.stringify({ error: "trial_limit_reached" }),
      { status: 429, headers: { ...CORS, "Content-Type": "application/json" } }
    );
  }

  // Global ceiling, checked before any provider spend. A request
  // rejected here has already consumed one per-IP slot; that day
  // is exhausted either way, and the error shape is the one the
  // frontend already handles.
  const { data: globalCount, error: globalErr } = await supabase.rpc("increment_trial_usage", {
    p_ip: GLOBAL_BUCKET,
    p_day: today,
  });
  if (globalErr) {
    console.error("trial-chat: global usage increment failed", globalErr.message);
    return new Response(JSON.stringify({ error: "temporarily unavailable" }), { status: 500, headers: CORS });
  }
  if ((globalCount as number) > DAILY_LIMIT_GLOBAL) {
    return new Response(
      JSON.stringify({ error: "trial_limit_reached" }),
      { status: 429, headers: { ...CORS, "Content-Type": "application/json" } }
    );
  }

  const remaining = DAILY_LIMIT_PER_IP - (newCount as number);

  const stream = new ReadableStream({
    async start(controller) {
      const enc = new TextEncoder();
      let errorMessage: string | null = null;

      try {
        let streamedText = "";
        const result = await completeFreeTier(supabase, ANTHROPIC_API_KEY, OPENAI_API_KEY, {
          modelKey: "haiku",
          anthropicModel: ANTHROPIC_MODEL,
          system: SYSTEM_PROMPT,
          messages: [{ role: "user", content: message }],
          maxTokens: MAX_TOKENS,
          onTextDelta: (text) => {
            controller.enqueue(enc.encode(text));
            streamedText += text;
          },
        });

        // Broadened beyond the original "refusal"-only check (found live
        // 2026-10-08 investigating a real user report of a dead-end "(no
        // response)" on an unusual prompt): Claude can occasionally land on
        // a stop_reason other than the literal "refusal" while still
        // emitting zero visible text, and the old check silently fell
        // through to chat.html's generic "(no response)" fallback with no
        // explanation either way.
        if (!streamedText.trim()) {
          errorMessage = result.stopReason === "refusal"
            ? "Aethyro declined to answer that request."
            : "Aethyro didn't generate a reply to that — try rephrasing your question.";
        } else if (result.stopReason === "max_tokens") {
          // The free preview's 400-token cap can cut a real answer off
          // mid-sentence with no indication to the user that it was
          // truncated rather than just ending there. Append a visible note
          // so it reads as an intentional preview limit, not a broken reply.
          const note = "\n\n*(cut short — this is the free preview; [sign up](/app/signup.html) for full-length answers)*";
          controller.enqueue(enc.encode(note));
        }
      } catch (err) {
        errorMessage = err instanceof Error ? err.message : String(err);
        console.error("trial chat error", errorMessage);
      }

      controller.enqueue(
        enc.encode(`${USAGE_MARK}${JSON.stringify({ remaining, error: errorMessage })}`)
      );
      controller.close();
    },
  });

  return new Response(stream, {
    headers: { ...CORS, "Content-Type": "text/plain; charset=utf-8" },
  });
});
