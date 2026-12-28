// chat v61 — free-tier failsafe chain. A free account is no longer tied to a single
// provider: completeFreeTier() (_shared/llm.ts, chain engine in failover.ts) tries
// OpenAI gpt-6.1-terra, then gpt-6-luna (reasoning_effort "none"), then Anthropic Haiku
// as a last resort (only while the Anthropic circuit is closed; flag
// FREE_TIER_ANTHROPIC_LAST_RESORT). A step that errors, returns nothing, or shows no
// answer within 25s hands over to the next; a step that already streamed text is never
// followed by another (no duplicate reply). Billing is unchanged (Haiku rate whichever
// step answers). Also: free accounts get the web tools only on the OpenAI path (the
// GitHub/Notion connector tools stay Claude-only for them), the outer-catch retry is
// skipped for them (the chain already ran every step), auto-title and memory
// extraction run on Luna for free accounts (and for anyone while Anthropic's circuit is
// open) instead of silently failing, and a total failure shows a plain "not charged"
// message instead of the raw provider error.
// chat v60 — free tier. An account with no purchase (its own or its team's) is
// served on the Haiku billing rate by OpenAI gpt-6.1-terra only: modelKey is forced
// to "haiku" and forceProvider to "openai" before any other routing, so free usage
// never reaches the Anthropic account. Explicit sonnet/opus/gpt picks are served by
// Terra too and reported to the client as cost.lockedTier (upsell note); image
// attachments are refused with 403 free_tier_locked. A purchase-history lookup
// error is a 503. Ledger rows from free accounts carry metadata.free_tier = true.
// chat v59 — connector tools (GitHub/Notion) now authenticate with the real token. Since
// 2026-10-09 user_integrations.access_token is an encrypted bytea; this function selected
// the column directly and sent the ciphertext as the bearer token, so every github_*/notion_*
// tool call returned 401 (for Claude and GPT alike). Tokens are now read through the
// service-role-only get_integration_token() RPC, as connector-proxy does. No user had
// connected an integration, so no one was affected yet.
// chat v58 — GPT now has tools. An explicit "gpt" pick runs the same tool
// registry Claude gets (web_search, fetch_url, and the GitHub/Notion
// connector tools) through an OpenAI function-calling loop
// (_shared/openai_tools.ts), instead of being tools-free. The automatic
// Claude-down fallback gets only the two WEB tools -- connector tools are
// withheld there because the user didn't choose OpenAI (private repo/Notion
// content reaches OpenAI only on an explicit "GPT" pick). Same loop shape as
// Claude's: 4 tool rounds then a forced-text final call, tools run
// sequentially, only the final round's text is shown. Also: OpenAI model map
// moved from gpt-5.4 to gpt-6.1-terra / gpt-6.1-sol (see _shared/llm.ts for
// the price match), three new read-only GitHub tools (github_read_issue,
// github_list_pull_requests, github_list_commits) offered to Claude and GPT
// alike when GitHub is connected, and today's date (UTC) is now in the system
// prompt. Billing is unchanged: a GPT turn still bills at the Sonnet rate on
// summed tokens across rounds.
// chat v57 — backend-reviewer sweep fix (2026-10-18), closing a gap the
// v56 fix directly below left open: runFailoverCompletion()'s own
// onTextDelta/onThinkingDelta callbacks (used for BOTH the explicit
// model:"gpt" forced-OpenAI completion and the retry-path call below) never
// set hadPartialProgress, even though they enqueue real bytes to the client
// exactly like the plain Anthropic branches that DO set it. Concretely: an
// explicit "gpt" pick (forceProvider="openai") that streamed some text via
// this callback and then threw mid-stream would leave hadPartialProgress
// false, so the outer catch block's `if (hasImageAttachment ||
// hadPartialProgress) throw e;` guard would NOT fire, and it would retry via
// a second runFailoverCompletion(undefined) call -- streaming a second,
// duplicated reply on top of the first partial one. The exact bug class v56
// fixed for the tool-loop/plain-stream paths, just missed for this one.
// Fixed by setting hadPartialProgress = true inside both callbacks here too.
// Not deployed from this session -- same reasoning as v56's own note below
// (retyping this ~70KB file into a deploy call risks transcription drift);
// recommend the normal deploy-supabase.yml CI path on merge.
// chat v56 — backend-reviewer sweep fix (2026-10-17): the v54 retry-to-
// -failover path (generateCompletion() throws -> runFailoverCompletion())
// could trigger after the failed attempt had already consumed real tool-
// -round tokens or streamed real text/thinking bytes to the client, since
// inputTokens/outputTokens/controller.enqueue all happened eagerly, before
// the attempt was known to succeed. A later exception in the SAME attempt
// then triggered a full retry that double-counted tokens against the
// retry's own usage (finalize() bills off the combined running total) and
// could hand the client a second, concatenated reply glued onto a
// truncated first one. New `hadPartialProgress` flag: set the moment any
// of that happens, and the catch block now skips the retry (same as the
// existing hasImageAttachment guard) rather than risking either. A
// matching fix landed in _shared/llm.ts's own internal Anthropic-then-
// -OpenAI escalation (completeWithFailover), which has the identical shape
// and is trial-chat's primary completion path, not just this file's retry.
// chat v55 — added a fetch_url tool (Tavily's /extract endpoint, same key
// already configured for web_search) so the model can read the actual
// content of a URL the user pastes/references instead of guessing from the
// link text alone. Deliberately scoped to one page per call, no link-
// following -- a real multi-page site crawl needs an async job (edge
// functions have a wall-clock ceiling a real crawl can exceed) and belongs
// in its own feature reusing the existing agent_tasks infrastructure, not a
// synchronous tool call here. Same Anthropic-only tool-loop scope as
// web_search/GitHub/Notion -- an explicit "gpt" pick still skips all of it.
// chat v54 — multi-provider failover + an explicit "gpt" model pick, via the
// new supabase/functions/_shared/llm.ts module (shared with trial-chat).
// Scope, deliberately narrow: the tool-use loop below (web_search/GitHub/
// Notion) stays Anthropic-only -- OpenAI function-calling would be a much
// bigger lift than "add a fallback," and llm.ts's own header comment
// documents this as out of scope for v1. Two integration points instead:
// (1) if the Anthropic tool-enabled path throws for any reason (an actual
// outage, most commonly -- but also any other exception from that branch),
// the outer catch retries tools-free via completeWithFailover(), which
// itself gives Anthropic one more try before actually failing over to
// OpenAI. The user loses web_search/GitHub/Notion access for that one
// message but gets a real answer instead of a hard error. (2) body.model
// can now be "gpt" -- an explicit pick that skips the tool loop entirely
// and forces OpenAI via forceProvider, billed at the Sonnet rate (the
// product's explicit decision: same credit cost as the equivalent Claude
// tier, regardless of which provider actually answers -- see llm.ts's own
// billing-note comment). Both failover paths refuse to run if the message
// has an image attachment: completeWithFailover's OpenAI path flattens
// Anthropic-shaped content to text only (documented in llm.ts), which would
// silently drop an image rather than erroring -- better to surface a clear
// message than bill for an answer that ignored what was attached.
// chat v53 — fixed billing-without-delivery: finalize() no longer charges
// any credits (and skips the generation receipt) when assistantReply is
// genuinely empty (replyIsEmpty -- refusal, thinking-budget exhaustion, or
// a dropped stream). Previously the v49 fix only ever added the client-
// facing `responseError` explanation; the actual `credit_ledger` charge
// was untouched, so a turn that delivered zero output text could still
// bill the existing 1-credit floor. Found live 2026-10-10 auditing real
// production data (not a hypothetical): 37 of 111 total user messages
// across the whole product had no saved assistant reply, and 12 of those
// had a real chat_usage charge land within 30 seconds of the send (115
// credits total on a conservative, tightly-time-windowed count -- the
// real total across a looser window was higher). Input tokens are still
// consumed server-side on an empty turn, but that's a cost this product
// absorbs, not one to pass to a user who received nothing back.
// chat v52 — added an optional monthly spend cap: profiles.monthly_spend_cap_credits
// (client-set, null = no cap). The pre-send gate now computes a worst-case
// credit estimate for the message about to run (input tokens from this
// message's length + the real max_tokens ceiling for the resolved model/
// thinking mode, at that model's own rates -- the same "up to ~N credits"
// framing the existing low-balance banner already uses, not a promise of
// exact precision) and blocks with a distinct 402 if spend-so-far-this-
// month + that estimate would exceed the cap. get_monthly_spend(uuid) is
// the new RPC (own migration), scoped to the user's own ledger rows, not
// the team-pooled balance get_credit_balance() understands -- this cap is
// a personal safety rail, not a team policy. finalize()'s cost JSON now
// also reports monthlySpend/monthlyCap (when a cap is set) so the client
// can show running progress passively, not just the hard block. Built
// directly from real pre-launch feedback: a hard, visible ceiling was the
// single most-repeated ask across independent reviewers of the pricing
// model, more than any other single point raised.
// chat v51 — added ongoing real-testimonial collection: finalize() now calls
// the new request_testimonial_if_eligible RPC after the low-credit/auto-topup
// block, which fires send-testimonial-request (a one-time, low-pressure
// ask email) the first time a user crosses 10+ messages or returns on a
// 2nd distinct calendar day -- and never again for that user. Built after
// manually identifying and personally emailing the first 3-4 real engaged
// users turned up a need for a repeatable version of the same ask, with
// replies landing in a new testimonials table for admin moderation
// (app/admin.html's new Reviews panel) rather than ever auto-publishing.
// chat v50 — made model:"auto" and the system prompt more intelligent after a
// real user complaint: a technical, specific follow-up question ("i dont
// have a hood", inside a multi-turn car-parts-fitment thread) got routed to
// Haiku and answered with circular clarifying questions ending in
// impractical advice ("go borrow/buy a hood just to test-fit it") instead of
// a decisive, grounded answer. Two independent fixes:
// (1) classifyModelFromEmbedding only ever embeds the CURRENT message, with
// no view of historyRaw (already sitting in memory) -- a short substantive
// reply mid-thread reads as trivially "light" in isolation even when the
// conversation it's part of is a hard technical problem. Added a floor:
// requestedModel==="auto" + classified "haiku" + historyRaw non-empty +
// message isn't a genuine trivial acknowledgment (AUTO_LIGHT_RE) now floors
// to "sonnet". Only affects follow-ups in an ongoing conversation; a brand
// new conversation's opening message is unaffected.
// (2) systemPrompt now explicitly tells the model to lead with a decisive,
// concrete answer/estimate rather than re-asking a question the user has
// effectively already answered, and broadens the web_search guidance beyond
// "time-sensitive" topics to cover specific real-world product/part/
// compatibility questions where real documented data (specs, forum reports)
// beats generic reasoning -- search before telling a user to go acquire or
// physically test something just to find out.
// chat v49 — found and fixed a real live bug (user report: "no response"
// sending a confusing/garbled message, twice in a row). finalize() never
// sent an `error` field in its USAGE_MARK JSON at all, so a refusal or an
// extended-thinking budget exhausted before any text_delta ever fired left
// the client with literally zero bytes and no explanation -- just the
// generic chat.html "(no response)" fallback, after still being billed at
// least 1 credit. Fixed: finalize() now takes a stopReason param and
// includes an explicit `error` message when assistantReply is empty
// (mirrors trial-chat/index.ts's equivalent, broadened check); the main
// streaming branch also flushes thinkingText via THINK_MARK if the model's
// thinking budget ran out before thinkingEmitted ever fired, so the
// reasoning panel still shows instead of nothing at all.
// chat v48 — CORS was a bare "*", letting any website make authenticated
// cross-origin calls against this billed endpoint. Locked to aethyro.com
// (+ this project's Cloudflare preview subdomains, so branch/commit
// previews can still exercise live chat) via a per-request origin check
// that only ever echoes back a recognized Origin; any other caller gets
// the production origin, which the browser's own CORS enforcement then
// rejects for them. Audit item, not a live-exploit finding — Bearer
// tokens aren't auto-attached cross-site the way cookies are, so this is
// defense-in-depth, not a fix for an active leak.
// chat v47 — credit-aware router cap: model:"auto" no longer resolves to
// Opus (the most expensive model) once a user's balance drops below
// AUTO_MODEL_CREDIT_FLOOR (100, half the free signup grant); it tops out
// at Sonnet instead. Never touches an explicit model choice. Real data
// motivating this: 82% of all billed messages were Opus against a
// one-time 100-credit free grant, and 89% of users who ever opened a
// chat never returned on a second day -- the auto-router had zero
// balance-awareness, so new users could burn their entire free grant on
// a handful of auto-routed Opus replies with no runway left to discover
// anything else the product does.
// chat v46 — adds signed generation receipts: finalize() now calls the new
// create_generation_receipt RPC right after billing and includes the
// result (payload + HMAC-SHA256 signature) in USAGE_MARK as `receipt`, so
// the client gets a tamper-evident record of model/tokens/cost/context for
// every reply in the same response, no follow-up round trip. Counterpart
// to the existing deletion receipts; see that migration's own comment and
// 20261006000000_generation_receipts.sql for why the RPC only trusts this
// function's own service-role caller.
// chat v45 — found live 2026-10-05: a user whose balance went 47 -> -34
// credits in one Opus reply never got any notification, warning or
// depleted, since the low-credit email only fires for newBal in 1-30 and
// there was no branch at all for newBal <= 0 (only the reactive client-side
// "No credits left" banner, seen only if the user reopens the tab). Added an
// else-if branch below that fires send-low-credit-email with depleted:true
// when newBal <= 0, gated by its own new credits_depleted_warned_at cooldown
// column so it never competes with the existing warning email's cooldown.
// chat v37 — Phase 3: model:"auto" now resolves via a real nearest-centroid
// embedding classifier (classifyModelFromEmbedding -> classify_router_tier()
// DB function, pgvector) instead of routeAutoModel()'s keyword/length
// heuristic alone, which is now only the fallback when no embedding is
// available or the RPC fails. Centroids live in public.model_router_centroids,
// not as source literals -- see classifyModelFromEmbedding's own comment.
// chat v36 — chat_usage credit_ledger inserts now stamp team_id (from the
// acting user's profiles.team_id at insert time) so usage by any team
// member draws from the shared pool get_credit_balance() now understands.
// v35 — merges two independently-shipped v34 changes:
// (1) the low-credit path now also fires auto-topup-charge (fire-and-forget,
// alongside the existing send-low-credit-email) when the user has
// auto_topup_enabled — an off-session Stripe charge for their configured
// pack instead of just a warning email. Independent cooldown from the
// email's 24h one; auto-topup-charge enforces its own.
// (2) adds model:"auto" support. The client can now send model:"auto"
// instead of a fixed haiku/sonnet/opus key; routeAutoModel() picks a real
// MODEL_MAP key with a cheap rule-based heuristic (message length, a few
// keyword signals, presence of attachments) run before the Anthropic call —
// no second LLM call, no added latency. The resolved model is billed and
// reported exactly like an explicit choice; USAGE_MARK's cost object also
// carries requestedModel so the client can show "Auto → Opus" instead of
// just "Opus" when routing picked it.
// v33 — chat_usage credit_ledger inserts now carry metadata: {model,
// input_tokens, output_tokens}, so a per-model cost-mix breakdown (added to
// dashboard.html this session) has real data to chart going forward. Rows
// from before this deploy have metadata: null and are excluded from that
// chart rather than counted as "unknown".
// v32 — fixes every internal supaAdmin.functions.invoke() call (embed-content
// x2, send-low-credit-email): supabase-js does NOT auto-send an Authorization
// header derived from the client's key when that key is one of Supabase's
// newer sb_secret_... format service-role keys (confirmed live: default invoke()
// got a 401 from embed-content's own auth check; passing the header explicitly
// returned 200). send-low-credit-email never worked at all — it doesn't check
// Authorization, it checks a custom X-Internal-Key header nothing was setting.
// Every internal function call here now passes its required header explicitly.
// Also carries v31's EdgeRuntime.waitUntil() fix (the fire-and-forget memory
// block could get killed mid-flight when the isolate froze right after
// controller.close()), v30's extended-thinking fix (claude-opus-5-5/
// claude-sonnet-5 reject {type:"enabled",budget_tokens}; switched to
// {type:"adaptive",display:"summarized"}), and v29's per-message cost
// breakdown (credits/tokens/rates) in USAGE_MARK.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2?target=deno";
import Anthropic from "https://esm.sh/@anthropic-ai/sdk@0.24.3?target=deno";
import {
  completeWithFailover, completeFreeTier, isCircuitOpen,
  FREE_TIER_LUNA_MODEL, FREE_TIER_ANTHROPIC_LAST_RESORT,
} from "../_shared/llm.ts";
import { hasPurchased } from "../_shared/freetier.ts";
import { reserveCreditsWith, settleReservationWith } from "../_shared/billing.ts";
import { validateChatBody } from "../_shared/chat-limit.ts";
import { encodeGithubRepo, encodeGithubPath, encodeNotionId, validateConnectorQuery } from "../_shared/connector-path.ts";

// CORS is locked to aethyro.com + this project's Cloudflare preview
// subdomains (<branch-or-commit>-aethyro-landing.<account>.workers.dev) —
// previously a bare "*", which let any site make authenticated
// cross-origin calls against this billed endpoint. Any other origin falls
// back to the production origin (not echoed), so the browser's own CORS
// check rejects the response for a caller we don't recognize.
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

const SUPABASE_URL      = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE_ROLE_KEY  = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANTHROPIC_API_KEY = Deno.env.get("ANTHROPIC_API_KEY")!;
const OPENAI_API_KEY    = Deno.env.get("OPENAI_API_KEY"); // optional -- undefined just means no fallback/no "gpt" pick available
const TAVILY_API_KEY    = Deno.env.get("TAVILY_API_KEY");
const VOYAGE_API_KEY    = Deno.env.get("VOYAGE_API_KEY");

const TITLE_MODEL         = "claude-haiku-4-5-20251001";
const VOYAGE_MODEL        = "voyage-4-lite";
const MAX_TOKENS          = 4096;
const TITLE_TOKENS        = 80;
const LOW_CREDIT_THRESHOLD = 30;
// Credit-aware router cap: below this balance, model:"auto" stops
// offering Opus and tops out at Sonnet -- never affects an explicit
// model choice. Real data (2026-10-06): 82% of all billed messages were
// Opus against a one-time 100-credit free grant, and 89% of users who
// ever chatted never returned on a second day -- the auto-router had no
// awareness of remaining balance at all, so a low-balance account could
// still get auto-routed to the most expensive model right before the
// wall. Set to half the free signup grant, giving real extra runway
// instead of a last-second warning.
const AUTO_MODEL_CREDIT_FLOOR = 100;
const MAX_ATTACHMENTS     = 3;
const MAX_TOOL_ROUNDS     = 4;
const CHAT_RATE_LIMIT_PER_MINUTE = 20;

const MODEL_MAP: Record<string, string> = {
  haiku:  "claude-haiku-4-5-20251001",
  sonnet: "claude-sonnet-5",
  opus:   "claude-opus-5-5",
};
const CREDIT_RATES: Record<string, { input: number; output: number }> = {
  haiku:  { input: 0.08,  output: 0.40  },
  sonnet: { input: 0.30,  output: 1.50  },
  opus:   { input: 1.50,  output: 7.50  },
};

// Cheap, rule-based router for model:"auto" — no LLM call, runs synchronously
// before the real request. Errs toward Opus whenever a signal is ambiguous;
// only routes down to Haiku for clearly trivial messages, and never routes
// an attachment (document/image) below Sonnet.
const AUTO_HEAVY_SIGNALS = [
  "audit", "security", "vulnerab", "architecture", "refactor", "debug",
  "prove", "optimi", "algorithm", "strategy", "analyz", "analysis",
  "contract", "legal", "compliance", "research", "comprehensive",
  "in-depth", "in depth", "detailed plan", "step by step", "step-by-step",
  "compare", "pros and cons", "root cause", "design a", "write a full",
];
const AUTO_LIGHT_RE = /^(hi|hey|hello|yo|sup|thanks|thank you|thx|ok|okay|cool|nice|great|sure|yes|no|got it|sounds good|np|k)\b[.!?]*$/i;

function routeAutoModel(message: string, attachments: Attachment[]): "haiku" | "sonnet" | "opus" {
  const trimmed = message.trim();
  const lower = trimmed.toLowerCase();
  const len = trimmed.length;

  if (attachments.length > 0) {
    // Documents/images need real reading comprehension; never trivialize these.
    return len > 400 || AUTO_HEAVY_SIGNALS.some(s => lower.includes(s)) ? "opus" : "sonnet";
  }

  const isHeavy = len > 500 || AUTO_HEAVY_SIGNALS.some(s => lower.includes(s));
  if (isHeavy) return "opus";

  const isLight = len > 0 && len <= 40 && (AUTO_LIGHT_RE.test(trimmed) || !/[?]/.test(trimmed) && len <= 15);
  if (isLight) return "haiku";

  return "sonnet";
}

// Phase 3: smarter auto-model router. classify_router_tier() is a DB-side
// SQL function (public.model_router_centroids + pgvector's <=> operator)
// that returns the nearest of 3 reference centroids (light/medium/heavy) by
// cosine distance -- same pattern match_memory_embeddings/match_document_chunks
// already use for semantic retrieval, just applied to routing instead.
// Centroids are unit-normalized mean voyage-4-lite embeddings over ~25
// curated example prompts per tier; leave-one-out cross-validation on that
// set was 94.7% accurate (71/75), with every miss an adjacent-tier confusion
// (light<->medium), never a light/heavy or medium/heavy mix-up. Deliberately
// NOT inlined as source-code literals (an earlier attempt at that briefly
// broke this function entirely via a botched large deploy — see recent-
// work-log) -- keeping this file small and pushing the big data into the DB
// is both safer to ship and consistent with how this codebase already does
// vector similarity everywhere else.
async function classifyModelFromEmbedding(
  supaAdmin: ReturnType<typeof createClient>,
  embedding: number[] | null,
  message: string,
  attachments: Attachment[],
): Promise<"haiku" | "sonnet" | "opus"> {
  let tier: "light" | "medium" | "heavy" | null = null;
  if (embedding) {
    const { data, error } = await supaAdmin.rpc("classify_router_tier", { p_embedding: embedding });
    if (!error && (data === "light" || data === "medium" || data === "heavy")) tier = data;
  }
  // Falls back to the keyword/length heuristic above whenever no embedding
  // is available (Voyage down, no API key, timeout) or the RPC itself
  // failed for any reason -- must never be a single point of failure.
  if (!tier) return routeAutoModel(message, attachments);

  // Safety nets, same asymmetric bias as the heuristic ("err toward Opus
  // whenever ambiguous") — both can only push the tier UP, never down.
  const lower = message.trim().toLowerCase();
  if (AUTO_HEAVY_SIGNALS.some(s => lower.includes(s))) tier = "heavy";
  if (attachments.length > 0 && tier === "light") tier = "medium";

  return tier === "light" ? "haiku" : tier === "heavy" ? "opus" : "sonnet";
}

const TOOL_MARK  = "\x01";
const USAGE_MARK = "\x00";
const THINK_MARK = "\x02";
const MAX_TOKENS_THINKING = 8192;

// ── Voyage AI embed (single text) ──────────────────────────────────────────────

async function embedText(text: string): Promise<number[] | null> {
  if (!VOYAGE_API_KEY) return null;
  try {
    const resp = await fetch("https://api.voyageai.com/v1/embeddings", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${VOYAGE_API_KEY}`,
      },
      body: JSON.stringify({ model: VOYAGE_MODEL, input: [text] }),
      signal: AbortSignal.timeout(8000),
    });
    if (!resp.ok) return null;
    const data = await resp.json();
    return data.data?.[0]?.embedding ?? null;
  } catch {
    return null;
  }
}

// ── Web search ──────────────────────────────────────────────────────────────

async function executeWebSearch(query: string): Promise<string> {
  if (!TAVILY_API_KEY) return "Search unavailable.";
  try {
    const resp = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: TAVILY_API_KEY,
        query,
        max_results: 5,
        include_answer: true,
        search_depth: "basic",
      }),
      signal: AbortSignal.timeout(9000),
    });
    if (!resp.ok) return `Search failed (${resp.status}).`;
    const data = await resp.json();
    let out = "";
    if (data.answer) out += `Summary: ${data.answer}\n\n`;
    if (data.results?.length) {
      out += "Sources:\n" + data.results.slice(0, 5).map(
        (r: any, i: number) =>
          `${i + 1}. ${r.title}\n   URL: ${r.url}\n   ${(r.content || "").slice(0, 400)}`
      ).join("\n\n");
    }
    return out.slice(0, 8000) || "No results found.";
  } catch {
    return "Search timed out or failed.";
  }
}

// ── Single-page fetch (read a specific URL) ─────────────────────────────────
// Tavily's /extract endpoint, not /search -- same account/key, pulls clean
// content from a URL the user already knows about (a link they pasted),
// rather than discovering URLs from a query. Deliberately NOT a crawler: one
// request, up to a few explicit URLs, no link-following. A real multi-page
// crawl needs an async job (edge functions have a wall-clock execution
// ceiling a real crawl can exceed) and belongs in its own feature reusing
// the existing agent_tasks infrastructure, not a synchronous tool call here.

async function executeFetchUrl(url: string): Promise<string> {
  if (!TAVILY_API_KEY) return "Page fetch unavailable.";
  try {
    // Tavily's own docs describe Bearer-header auth for /extract, but this
    // account's key rejected that live (401 "missing or invalid API key") --
    // confirmed via a direct curl before shipping. The existing /search call
    // below already proves this key works via the api_key body param, so
    // /extract uses the same style rather than trusting the generic docs.
    const resp = await fetch("https://api.tavily.com/extract", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: TAVILY_API_KEY,
        urls: [url],
        format: "markdown",
        extract_depth: "basic",
      }),
      signal: AbortSignal.timeout(12000),
    });
    if (!resp.ok) return `Fetch failed (${resp.status}).`;
    const data = await resp.json();
    const result = data.results?.[0];
    if (result?.raw_content) {
      return result.raw_content.slice(0, 10000);
    }
    const failure = data.failed_results?.[0];
    return failure?.error ? `Could not read that page: ${failure.error}` : "That page returned no readable content.";
  } catch {
    return "Page fetch timed out or failed.";
  }
}

// ── GitHub proxy ───────────────────────────────────────────────────────────────

// owner/repo, file paths and Notion ids as the model supplies them are
// validated/encoded by _shared/connector-path.ts before being spliced
// into an API path (the old repo regex admitted ".." segments).

async function githubRequest(token: string, path: string): Promise<any> {
  const resp = await fetch(`https://api.github.com${path}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    signal: AbortSignal.timeout(8000),
  });
  if (!resp.ok) throw new Error(`GitHub ${resp.status}`);
  return resp.json();
}

// ── Notion proxy ───────────────────────────────────────────────────────────────

async function notionRequest(token: string, path: string, method = "GET", body?: any): Promise<any> {
  const resp = await fetch(`https://api.notion.com/v1${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Notion-Version": "2022-06-28",
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(8000),
  });
  if (!resp.ok) throw new Error(`Notion ${resp.status}`);
  return resp.json();
}

function extractNotionText(blocks: any[]): string {
  return blocks.map(b => {
    const rt = b[b.type]?.rich_text;
    return rt ? rt.map((t: any) => t.plain_text || "").join("") : "";
  }).filter(Boolean).join("\n").slice(0, 6000);
}

// ── Memory helpers ───────────────────────────────────────────────────────────

type UserMemory = {
  name?: string;
  occupation?: string;
  company?: string;
  location?: string;
  preferences?: string[];
  projects?: string[];
  facts?: string[];
};

function formatMemory(m: UserMemory): string {
  const lines: string[] = [];
  if (m.name) lines.push(`Name: ${m.name}`);
  if (m.occupation) lines.push(`Occupation: ${m.occupation}`);
  if (m.company) lines.push(`Company: ${m.company}`);
  if (m.location) lines.push(`Location: ${m.location}`);
  if (m.preferences?.length) lines.push(`Preferences: ${m.preferences.join(", ")}`);
  if (m.projects?.length) lines.push(`Projects: ${m.projects.join(", ")}`);
  if (m.facts?.length) lines.push(`Facts: ${m.facts.join("; ")}`);
  return lines.join("\n");
}

function mergeMemory(existing: UserMemory, incoming: Partial<UserMemory>): UserMemory {
  const merged: any = { ...existing };
  for (const key of Object.keys(incoming) as (keyof UserMemory)[]) {
    const val = incoming[key];
    if (val === null || val === undefined || val === "") continue;
    if (Array.isArray(val) && Array.isArray(merged[key])) {
      merged[key] = [...new Set([...(merged[key] as string[]), ...(val as string[])])].slice(0, 12);
    } else {
      merged[key] = val;
    }
  }
  return merged;
}

// ── Attachment helpers ──────────────────────────────────────────────────────────

type Attachment = {
  type: "text" | "image";
  filename: string;
  content?: string;
  data?: string;
  mediaType?: string;
};

type ContentBlock =
  | { type: "text"; text: string }
  | { type: "image"; source: { type: "base64"; media_type: string; data: string } };

function buildUserContent(message: string, attachments: Attachment[]): string | ContentBlock[] {
  if (!attachments.length) return message;
  const blocks: ContentBlock[] = [];
  for (const att of attachments.slice(0, MAX_ATTACHMENTS)) {
    if (att.type === "image" && att.data && att.mediaType) {
      blocks.push({ type: "image", source: { type: "base64", media_type: att.mediaType as any, data: att.data } });
    } else if (att.type === "text" && att.content != null) {
      blocks.push({ type: "text", text: `[Attached file: ${att.filename}]\n---\n${att.content.slice(0, 30000)}\n---` });
    }
  }
  blocks.push({ type: "text", text: message });
  return blocks;
}

// ── Main handler ───────────────────────────────────────────────────────────────

serve(async (req) => {
  const CORS = corsHeadersFor(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST")
    return new Response("Method Not Allowed", { status: 405, headers: CORS });

  const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/, "");
  if (!jwt)
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401, headers: { ...CORS, "Content-Type": "application/json" },
    });

  const supaUser = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${jwt}` } },
  });
  const { data: { user }, error: userErr } = await supaUser.auth.getUser();
  if (userErr || !user)
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401, headers: { ...CORS, "Content-Type": "application/json" },
    });

  const supaAdmin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

  // Per-user rate limit: a fixed 1-minute window, keyed by user id, shared
  // RPC with api-chat (see increment_rate_limit's own migration). Checked
  // before body parsing so a request that's merely too frequent never pays
  // JSON-parse/credit-check cost. A failed RPC call fails open (logs, lets
  // the request through) rather than blocking real users on an infra hiccup
  // -- same posture this function already takes with best-effort background
  // work elsewhere.
  {
    const windowStart = new Date(Math.floor(Date.now() / 60000) * 60000).toISOString();
    const { data: rlCount, error: rlErr } = await supaAdmin.rpc("increment_rate_limit", {
      p_key_type: "chat_user", p_key_value: user.id, p_window_start: windowStart,
    });
    if (rlErr) {
      console.error("chat: rate limit check failed", rlErr.message);
    } else if (typeof rlCount === "number" && rlCount > CHAT_RATE_LIMIT_PER_MINUTE) {
      return new Response(JSON.stringify({ error: "Too many requests, please slow down" }), {
        status: 429, headers: { ...CORS, "Content-Type": "application/json", "Retry-After": "60" },
      });
    }
  }

  let body: any;
  try { body = await req.json(); } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON" }), {
      status: 400, headers: { ...CORS, "Content-Type": "application/json" },
    });
  }

  // Input bound (2026-12-28 draft): caps before credit/Voyage/provider
  // spend; see _shared/chat-limit.ts. Partial reserve means an unbounded
  // prompt's real cost could far exceed credits settled.
  const chatVerdict = validateChatBody(body);
  if (!chatVerdict.ok)
    return new Response(JSON.stringify({ error: chatVerdict.error }), {
      status: chatVerdict.status, headers: { ...CORS, "Content-Type": "application/json" },
    });

  const message: string   = (body.message || "").trim();
  const historyRaw        = Array.isArray(body.history) ? body.history : [];
  const attachments       = Array.isArray(body.attachments) ? body.attachments.slice(0, MAX_ATTACHMENTS) : [];
  const conversationId    = body.conversation_id || null;
  const requestedModel: "auto" | "haiku" | "sonnet" | "opus" | "gpt" =
    body.model === "auto" ? "auto"
    : body.model === "gpt" ? "gpt"
    : (["haiku", "sonnet", "opus"].includes(body.model) ? body.model : "haiku");
  // completeWithFailover's OpenAI path flattens Anthropic-shaped content
  // blocks to text only (see _shared/llm.ts) -- an image attachment would
  // silently vanish rather than erroring. An explicit "gpt" pick with an
  // image attached is rejected up front rather than billing for an answer
  // that never actually saw it.
  const hasImageAttachment = attachments.some((a: Attachment) => a.type === "image");

  if (!message && !attachments.length)
    return new Response(JSON.stringify({ error: "Empty message" }), {
      status: 400, headers: { ...CORS, "Content-Type": "application/json" },
    });

  if (requestedModel === "gpt" && hasImageAttachment)
    return new Response(JSON.stringify({ error: "GPT doesn't support image attachments yet — switch to a Claude model for this message." }), {
      status: 400, headers: { ...CORS, "Content-Type": "application/json" },
    });

  // Credit check
  // Fail closed (2026-11-06): get_credit_balance() coalesces to 0, so a
  // non-number result can only mean the RPC itself failed. Treating that as
  // "no problem" let a billed completion run with an unverifiable balance.
  const { data: balance, error: balanceErr } = await supaAdmin.rpc("get_credit_balance", { p_user_id: user.id });
  if (balanceErr || typeof balance !== "number") {
    console.error("chat: credit balance lookup failed", balanceErr?.message ?? "non-numeric result");
    return new Response(JSON.stringify({ error: "Billing temporarily unavailable. Please try again in a moment." }), {
      status: 503, headers: { ...CORS, "Content-Type": "application/json" },
    });
  }
  if (balance <= 0)
    return new Response(JSON.stringify({ error: "No credits", balance: 0 }), {
      status: 402, headers: { ...CORS, "Content-Type": "application/json" },
    });

  // ── Load profile, memory, integrations in parallel ────────────────────────
  // embedText(message) here does double duty: it's already needed below for
  // semantic memory/document retrieval, and reusing it for "auto" model
  // classification (instead of a second Voyage call) costs zero extra
  // latency -- the classifier just runs after this Promise.all resolves.
  const [profileRes, integrationsRes, queryEmbedding] = await Promise.all([
    supaAdmin.from("profiles").select("workspace_context, memory, team_id, monthly_spend_cap_credits").eq("id", user.id).single(),
    // access_token is deliberately NOT selected: since 2026-10-09 it is a pgp-encrypted bytea,
    // readable only through get_integration_token() (see below).
    supaAdmin.from("user_integrations").select("provider, metadata").eq("user_id", user.id),
    embedText(message),
  ]);

  // Free tier (2026-11-08): no purchase by this user or their team => Haiku
  // billing rate, served by OpenAI gpt-6.1-terra, never the Anthropic account.
  // Sonnet/Opus/GPT picks and image attachments are what a pack unlocks.
  // Fails closed: an unreadable purchase history is a 503, never a paid tier.
  const purchaseCheck = await hasPurchased(supaAdmin, user.id, profileRes.data?.team_id);
  if (!purchaseCheck.ok) {
    console.error("chat: purchase lookup failed", purchaseCheck.error);
    return new Response(JSON.stringify({ error: "Billing temporarily unavailable. Please try again in a moment." }), {
      status: 503, headers: { ...CORS, "Content-Type": "application/json" },
    });
  }
  const freeTier = !purchaseCheck.purchased;
  let lockedTier: "sonnet" | "opus" | "gpt" | null = null;
  if (freeTier && hasImageAttachment)
    return new Response(JSON.stringify({ error: "Image attachments unlock with any credit pack (from $4). Free credits cover text chat." , code: "free_tier_locked" }), {
      status: 403, headers: { ...CORS, "Content-Type": "application/json" },
    });

  let modelKey: "haiku" | "sonnet" | "opus";
  // Explicit OpenAI pick skips the embedding classifier entirely and forces
  // completeWithFailover straight to OpenAI (no Anthropic attempt, no
  // circuit-breaker check) -- "gpt" is a deliberate choice, not a fallback.
  let forceProvider: "openai" | undefined;
  if (freeTier) {
    modelKey = "haiku";
    forceProvider = "openai";
    if (requestedModel === "sonnet" || requestedModel === "opus" || requestedModel === "gpt") lockedTier = requestedModel;
  } else if (requestedModel === "gpt") {
    modelKey = "sonnet";
    forceProvider = "openai";
  } else if (requestedModel === "auto") {
    modelKey = await classifyModelFromEmbedding(supaAdmin, queryEmbedding, message, attachments);
    if (modelKey === "haiku" && historyRaw.length > 0 && !AUTO_LIGHT_RE.test(message.trim())) {
      // The classifier only ever embeds this one message -- it has no view of
      // historyRaw, which is already sitting right here in memory. A short,
      // substantive reply inside an ongoing technical thread ("i dont have a
      // hood") reads as trivially "light" in isolation even when the
      // conversation it's part of is anything but. Reserve the Haiku floor for
      // genuine trivial acknowledgments (still caught by AUTO_LIGHT_RE below)
      // and give every other mid-conversation follow-up at least Sonnet.
      modelKey = "sonnet";
    }
    if (modelKey === "opus" && typeof balance === "number" && balance < AUTO_MODEL_CREDIT_FLOOR) {
      modelKey = "sonnet";
    }
  } else {
    modelKey = requestedModel;
  }
  const MODEL    = MODEL_MAP[modelKey];
  const rates    = CREDIT_RATES[modelKey];
  const supportsThinking = MODEL === MODEL_MAP.sonnet || MODEL === MODEL_MAP.opus;

  // Monthly spend cap — a hard, user-set ceiling, enforced before the
  // Anthropic call rather than discovered after the fact. The estimate is
  // deliberately worst-case (this message's length for input, the real
  // max_tokens ceiling for output) rather than a prediction of the actual
  // reply length, since every model's output rate here dwarfs its input
  // rate -- a confident "it'll probably use less" estimate would be the
  // wrong thing to build trust on. See chat v52's header comment.
  // Fail closed: an unreadable profile would silently disable the monthly cap.
  if (profileRes.error || !profileRes.data) {
    console.error("chat: profile lookup failed", profileRes.error?.message ?? "no row");
    return new Response(JSON.stringify({ error: "Account state temporarily unavailable. Please try again in a moment." }), {
      status: 503, headers: { ...CORS, "Content-Type": "application/json" },
    });
  }
  const capCredits = profileRes.data?.monthly_spend_cap_credits;
  if (typeof capCredits === "number") {
    const estInputTokens = Math.ceil(message.length / 4);
    const estMaxTokens = supportsThinking ? MAX_TOKENS_THINKING : MAX_TOKENS;
    const worstCaseCost = Math.max(
      1,
      Math.ceil((estInputTokens / 1000) * rates.input + (estMaxTokens / 1000) * rates.output),
    );
    const { data: spentSoFar, error: spendErr } = await supaAdmin.rpc("get_monthly_spend", { p_user_id: user.id });
    if (spendErr || typeof spentSoFar !== "number") {
      console.error("chat: monthly spend lookup failed", spendErr?.message ?? "non-numeric result");
      return new Response(JSON.stringify({ error: "Billing temporarily unavailable. Please try again in a moment." }), {
        status: 503, headers: { ...CORS, "Content-Type": "application/json" },
      });
    }
    const spent = spentSoFar;
    if (spent + worstCaseCost > capCredits) {
      return new Response(JSON.stringify({
        error: "Monthly cap reached",
        monthly_spend: spent,
        monthly_cap: capCredits,
        estimated_cost: worstCaseCost,
      }), { status: 402, headers: { ...CORS, "Content-Type": "application/json" } });
    }
  }

  let existingMemory: UserMemory = {};
  let systemPrompt = "You are Aethyro, a highly capable AI assistant. Give direct, decisive answers: lead with your best concrete recommendation or estimate based on the specifics you've already been given, rather than repeating a clarifying question the user has effectively already answered. Only ask a follow-up question when you genuinely lack information needed to answer usefully — and when you do answer with incomplete information, state your assumption and commit to a real answer anyway rather than deferring the whole thing back to the user.";
  // Counts of retrieved context actually used, surfaced later in this
  // message's signed generation receipt (see finalize()) -- not just
  // whether retrieval ran, but how many hits cleared the similarity bar.
  let memoryContextCount = 0;
  let documentContextCount = 0;

  if (TAVILY_API_KEY) {
    systemPrompt += " You have a web_search tool — use it proactively not just for current events, news, prices, scores, and release dates, but for any specific real-world product, part number, or compatibility question where actual documented data (specs, forum reports, manufacturer pages) would beat general reasoning. Search before telling a user to go acquire or test something physically just to find out — check whether the answer is already documented online first. Answer from knowledge alone only for timeless, well-established facts. You also have a fetch_url tool — use it whenever the user pastes or references a specific URL they want read, summarized, or asked about, instead of guessing at a page's contents from its URL or title alone. It reads one page at a time; it does not crawl a whole site.";
  }

  // Today's date (UTC), so "latest" / "last 24 hours" questions and web_search
  // queries anchor to the real date instead of the model's training cutoff
  // (found 2026-11-06: briefings could surface a ~13-month-old story).
  systemPrompt += ` Today's date is ${new Date().toISOString().slice(0, 10)} (UTC).`;

  // Flat JSONB memory (structured facts)
  existingMemory = (profileRes.data?.memory && typeof profileRes.data.memory === "object")
    ? profileRes.data.memory as UserMemory
    : {};
  const memStr = formatMemory(existingMemory);
  if (memStr) systemPrompt += `\n\n--- What I know about you ---\n${memStr}`;

  // Workspace context
  if (profileRes.data?.workspace_context) {
    systemPrompt += `\n\n--- User context ---\n${profileRes.data.workspace_context}`;
  }

  // ── Semantic memory retrieval (vector similarity) ─────────────────────────
  if (queryEmbedding && VOYAGE_API_KEY) {
    const { data: memHits } = await supaAdmin.rpc("match_memory_embeddings", {
      p_user_id: user.id,
      p_embedding: queryEmbedding,
      p_limit: 5,
    });
    if (memHits?.length) {
      const relevant = memHits.filter((h: any) => h.similarity > 0.65).slice(0, 4);
      if (relevant.length) {
        memoryContextCount = relevant.length;
        systemPrompt += "\n\n--- Relevant past conversations ---";
        for (const h of relevant) {
          systemPrompt += `\n[${h.role}]: ${h.content.slice(0, 400)}`;
        }
      }
    }

    // ── Document RAG retrieval ─────────────────────────────────────────────
    const { data: docHits } = await supaAdmin.rpc("match_document_chunks", {
      p_user_id: user.id,
      p_embedding: queryEmbedding,
      p_limit: 3,
    });
    if (docHits?.length) {
      const relevant = docHits.filter((h: any) => h.similarity > 0.60).slice(0, 3);
      if (relevant.length) {
        documentContextCount = relevant.length;
        systemPrompt += "\n\n--- From your knowledge base ---";
        for (const h of relevant) {
          systemPrompt += `\n${h.content.slice(0, 600)}`;
        }
      }
    }
  }

  // ── Build connector tools dynamically ───────────────────────────
  // Connector tokens are stored encrypted (migration 20261009000000: access_token is a
  // pgp_sym_encrypt bytea). Reading the column directly returns the ciphertext as a hex
  // string, which was then sent to GitHub/Notion as the bearer token -- so every GitHub/
  // Notion tool call in chat has failed with a 401 since that migration (nobody had
  // connected an integration yet, so it went unnoticed). The only way to get the plaintext
  // is the service-role-only get_integration_token() RPC, as connector-proxy already does.
  // A lookup failure just means that connector's tools aren't offered this turn.
  const integrations = (integrationsRes.data || []) as { provider: string; metadata: any }[];
  async function connectedIntegration(provider: string) {
    const row = integrations.find(i => i.provider === provider);
    if (!row) return undefined;
    const { data: token, error: tokenErr } = await supaAdmin.rpc("get_integration_token", {
      p_user_id: user.id, p_provider: provider,
    });
    if (tokenErr || typeof token !== "string" || !token) {
      console.error(`chat: could not read ${provider} integration token`, tokenErr?.message ?? "empty result");
      return undefined;
    }
    return { ...row, access_token: token };
  }
  const [githubInt, notionInt] = await Promise.all([connectedIntegration("github"), connectedIntegration("notion")]);

  const connectorTools: Anthropic.Tool[] = [];

  if (githubInt?.access_token) {
    const login = githubInt.metadata?.login || "your repos";
    connectorTools.push(
      {
        name: "github_list_repos",
        description: `List ${login}'s GitHub repositories sorted by recent activity.`,
        input_schema: { type: "object" as const, properties: {}, required: [] },
      },
      {
        name: "github_list_issues",
        description: "List open issues in a GitHub repository.",
        input_schema: {
          type: "object" as const,
          properties: { repo: { type: "string", description: "owner/repo format" } },
          required: ["repo"],
        },
      },
      {
        name: "github_search_code",
        description: "Search code across GitHub repositories.",
        input_schema: {
          type: "object" as const,
          properties: { query: { type: "string", description: "Code search query" } },
          required: ["query"],
        },
      },
      {
        name: "github_read_file",
        description: "Read the contents of a file from a GitHub repository.",
        input_schema: {
          type: "object" as const,
          properties: {
            repo: { type: "string", description: "owner/repo" },
            path: { type: "string", description: "File path in repo" },
          },
          required: ["repo", "path"],
        },
      },
      {
        name: "github_read_issue",
        description: "Read one GitHub issue or pull request (title, state, body, first comments) by number.",
        input_schema: {
          type: "object" as const,
          properties: {
            repo: { type: "string", description: "owner/repo" },
            number: { type: "integer", description: "Issue or pull request number" },
          },
          required: ["repo", "number"],
        },
      },
      {
        name: "github_list_pull_requests",
        description: "List pull requests in a GitHub repository (open by default).",
        input_schema: {
          type: "object" as const,
          properties: {
            repo: { type: "string", description: "owner/repo" },
            state: { type: "string", enum: ["open", "closed", "all"], description: "Which pull requests to list (default open)" },
          },
          required: ["repo"],
        },
      },
      {
        name: "github_list_commits",
        description: "List the 10 most recent commits in a GitHub repository, optionally only those touching one file path.",
        input_schema: {
          type: "object" as const,
          properties: {
            repo: { type: "string", description: "owner/repo" },
            path: { type: "string", description: "Optional file path to filter by" },
          },
          required: ["repo"],
        },
      },
    );
  }

  if (notionInt?.access_token) {
    connectorTools.push(
      {
        name: "notion_search",
        description: "Search pages in the user's Notion workspace.",
        input_schema: {
          type: "object" as const,
          properties: { query: { type: "string", description: "Search query" } },
          required: ["query"],
        },
      },
      {
        name: "notion_read_page",
        description: "Read the full content of a Notion page by its ID.",
        input_schema: {
          type: "object" as const,
          properties: { page_id: { type: "string", description: "Notion page ID" } },
          required: ["page_id"],
        },
      },
    );
  }

  // Base tools
  const BASE_TOOLS: Anthropic.Tool[] = TAVILY_API_KEY
    ? [{
        name: "web_search",
        description: "Search the web for current, up-to-date information. Use proactively for questions about recent news, events, prices, scores, weather, release dates, specific product/part specifications or compatibility, or anything else where real documented data beats general reasoning. Answer from knowledge for timeless facts.",
        input_schema: {
          type: "object" as const,
          properties: { query: { type: "string", description: "Concise, specific search query" } },
          required: ["query"],
        },
      },
      {
        name: "fetch_url",
        description: "Read the full content of one specific web page the user has given you a URL for (pasted a link, referenced an article/doc/product page). Returns the page's text content. Does not search for a URL and does not crawl beyond the one page given.",
        input_schema: {
          type: "object" as const,
          properties: { url: { type: "string", description: "The full URL to read, including https://" } },
          required: ["url"],
        },
      }]
    : [];

  const TOOLS = [...BASE_TOOLS, ...connectorTools];

  // ── Tool execution ──────────────────────────────────────────────────────────────
  async function executeTool(blk: Anthropic.ToolUseBlock): Promise<string> {
    try {
      if (blk.name === "web_search") {
        return await executeWebSearch((blk.input as any).query || "");
      }

      if (blk.name === "fetch_url") {
        return await executeFetchUrl((blk.input as any).url || "");
      }

      if (blk.name.startsWith("github_") && githubInt?.access_token) {
        const token = githubInt.access_token;
        if (blk.name === "github_list_repos") {
          const repos = await githubRequest(token, "/user/repos?sort=pushed&per_page=20");
          return repos.map((r: any) => `${r.full_name} — ${r.description || ""} (${r.language || "?"}, ★${r.stargazers_count})`).join("\n");
        }
        if (blk.name === "github_list_issues") {
          const repo = encodeGithubRepo((blk.input as any).repo);
          if (!repo) return "Invalid repo (use owner/repo).";
          const issues = await githubRequest(token, `/repos/${repo}/issues?state=open&per_page=15`);
          return issues.map((i: any) => `#${i.number}: ${i.title} [${i.labels?.map((l: any) => l.name).join(", ") || ""}]`).join("\n");
        }
        if (blk.name === "github_search_code") {
          const qv = validateConnectorQuery((blk.input as any).query);
          if (!qv.ok) return `Invalid query: ${qv.error}.`;
          const result = await githubRequest(token, `/search/code?q=${encodeURIComponent(qv.query)}&per_page=10`);
          return (result.items || []).map((i: any) => `${i.repository?.full_name}/${i.path}`).join("\n");
        }
        if (blk.name === "github_read_file") {
          const repo = encodeGithubRepo((blk.input as any).repo);
          const path = encodeGithubPath((blk.input as any).path);
          if (!repo || !path) return "Invalid repo (use owner/repo) or file path.";
          const file = await githubRequest(token, `/repos/${repo}/contents/${path}`);
          const content = file.encoding === "base64" ? atob(file.content.replace(/\n/g, "")) : file.content;
          return content.slice(0, 10000);
        }
        if (blk.name === "github_read_issue") {
          const repo = encodeGithubRepo((blk.input as any).repo);
          const n = Number((blk.input as any).number);
          if (!repo || !Number.isInteger(n) || n < 1) return "Invalid repo (use owner/repo) or issue number.";
          const [issue, comments] = await Promise.all([
            githubRequest(token, `/repos/${repo}/issues/${n}`),
            githubRequest(token, `/repos/${repo}/issues/${n}/comments?per_page=10`),
          ]);
          const head = `#${issue.number} ${issue.title}\nState: ${issue.state} · by ${issue.user?.login || "?"}${issue.pull_request ? " · pull request" : ""}\n\n${(issue.body || "").slice(0, 3000)}`;
          const tail = (comments || []).map((c: any) => `— ${c.user?.login || "?"}: ${(c.body || "").slice(0, 800)}`).join("\n\n");
          return (head + (tail ? `\n\nComments:\n${tail}` : "")).slice(0, 10000);
        }
        if (blk.name === "github_list_pull_requests") {
          const repo = encodeGithubRepo((blk.input as any).repo);
          const { state } = blk.input as any;
          if (!repo) return "Invalid repo (use owner/repo).";
          const st = state === "closed" || state === "all" ? state : "open";
          const prs = await githubRequest(token, `/repos/${repo}/pulls?state=${st}&per_page=15`);
          return prs.map((p: any) => `#${p.number}: ${p.title} (${p.user?.login || "?"}${p.draft ? ", draft" : ""}) ${p.head?.ref} → ${p.base?.ref}`).join("\n") || "No pull requests.";
        }
        if (blk.name === "github_list_commits") {
          const repo = encodeGithubRepo((blk.input as any).repo);
          if (!repo) return "Invalid repo (use owner/repo).";
          const rawPath = (blk.input as any).path;
          if (rawPath !== undefined && rawPath !== null && rawPath !== "" && !encodeGithubPath(rawPath)) return "Invalid file path.";
          const filter = rawPath ? `&path=${encodeURIComponent(String(rawPath))}` : "";
          const commits = await githubRequest(token, `/repos/${repo}/commits?per_page=10${filter}`);
          return commits.map((c: any) => `${String(c.sha).slice(0, 7)} ${String(c.commit?.author?.date || "").slice(0, 10)} ${c.commit?.author?.name || "?"}: ${String(c.commit?.message || "").split("\n")[0].slice(0, 120)}`).join("\n") || "No commits.";
        }
      }

      if (blk.name.startsWith("notion_") && notionInt?.access_token) {
        const token = notionInt.access_token;
        if (blk.name === "notion_search") {
          const qv = validateConnectorQuery((blk.input as any).query, true);
          if (!qv.ok) return `Invalid query: ${qv.error}.`;
          const result = await notionRequest(token, "/search", "POST", {
            query: qv.query,
            page_size: 8,
            filter: { value: "page", property: "object" },
          });
          return (result.results || []).map((p: any) => {
            const title = p.properties?.title?.title?.[0]?.plain_text || p.properties?.Name?.title?.[0]?.plain_text || "Untitled";
            return `${title} (id: ${p.id})`;
          }).join("\n");
        }
        if (blk.name === "notion_read_page") {
          const pageId = encodeNotionId((blk.input as any).page_id);
          if (!pageId) return "Invalid Notion page id.";
          const [page, blocks] = await Promise.all([
            notionRequest(token, `/pages/${pageId}`),
            notionRequest(token, `/blocks/${pageId}/children?page_size=100`),
          ]);
          const title = page.properties?.title?.title?.[0]?.plain_text || page.properties?.Name?.title?.[0]?.plain_text || "Untitled";
          return `# ${title}\n\n${extractNotionText(blocks.results || [])}`;
        }
      }

      return "Tool execution failed or not supported.";
    } catch (e) {
      return `Error: ${(e as Error).message}`;
    }
  }

  // ── Format history ──────────────────────────────────────────────────────────────
  const formattedHistory = historyRaw
    .filter((m: any) => m.role === "user" || m.role === "assistant")
    .slice(-20)
    .map((m: any) => ({ role: m.role as "user" | "assistant", content: m.content }));

  const userContent = buildUserContent(message || "Please analyze the attached file.", attachments);

  let messages: Anthropic.MessageParam[] = [
    ...formattedHistory,
    { role: "user", content: userContent as any },
  ];

  const anthropic = new Anthropic({ apiKey: ANTHROPIC_API_KEY });

  // Small background completions (auto-title, memory extraction). Both used to
  // call Anthropic Haiku unconditionally and swallow every failure, so with
  // Anthropic down -- or, for a free account, never meant to be touched -- no
  // conversation was ever titled and no memory was ever extracted, with no error
  // anywhere. Now: gpt-6-luna (reasoning_effort "none", ~10x cheaper than Haiku)
  // for free accounts and for anyone while Anthropic's circuit is open; Claude
  // Haiku otherwise. A free account reaches Haiku only if Luna fails AND the
  // last-resort flag is on AND Anthropic is not known to be down. Returns ""
  // when nothing answered (callers already treat that as "skip").
  let anthropicDownMemo: Promise<boolean> | undefined;
  const anthropicDown = () => (anthropicDownMemo ??= isCircuitOpen(supaAdmin, "anthropic").catch(() => false));
  async function smallCompletion(prompt: string, maxTokens: number): Promise<string> {
    const viaLuna = async (): Promise<string> => {
      const r = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${OPENAI_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: FREE_TIER_LUNA_MODEL,
          messages: [{ role: "user", content: prompt }],
          max_completion_tokens: maxTokens,
          reasoning_effort: "none",
        }),
        signal: AbortSignal.timeout(15_000),
      });
      if (!r.ok) throw new Error(`OpenAI ${r.status}`);
      const j = await r.json();
      return String(j?.choices?.[0]?.message?.content ?? "").trim();
    };
    const viaClaude = async (): Promise<string> => {
      const r = await anthropic.messages.create({
        model: TITLE_MODEL,
        max_tokens: maxTokens,
        messages: [{ role: "user", content: prompt }],
      });
      return (r.content.length > 0 ? ((r.content[0] as any).text || "") : "").trim();
    };
    const down = await anthropicDown();
    const lunaFirst = !!OPENAI_API_KEY && (freeTier || down);
    if (lunaFirst) {
      try {
        const out = await viaLuna();
        if (out) return out;
      } catch (e) {
        console.error("chat: small completion on luna failed:", e instanceof Error ? e.message : String(e));
      }
    }
    if ((!freeTier || FREE_TIER_ANTHROPIC_LAST_RESORT) && !(down && lunaFirst)) {
      try {
        return await viaClaude();
      } catch (e) {
        // Anthropic can be dead while its breaker is closed (the 2-minute cool-down
        // lapses, and only a failing MAIN completion re-opens it -- an explicit
        // "GPT" pick never touches it). If Luna was not already tried, it is the
        // backup; otherwise rethrow (callers swallow, as before).
        if (!lunaFirst && OPENAI_API_KEY) {
          try {
            const out = await viaLuna();
            if (out) return out;
          } catch (e2) {
            console.error("chat: small completion fallback on luna failed:", e2 instanceof Error ? e2.message : String(e2));
          }
        }
        throw e;
      }
    }
    return "";
  }

  // Reserve/settle (2026-12-28 draft): hold credits BEFORE provider spend
  // so parallel turns can't jointly overdraw (each used to pass balance>0,
  // then charge post-hoc in finalize()). Partial hold = min(ceiling,
  // balance): chat's worst case (tool rounds + thinking final; opus output
  // alone ~184cr) exceeds the 100cr free grant, so requiring the full
  // ceiling would 402 solo low-balance users who succeed today. Solo
  // behavior is unchanged (settle overage can still overdraw one turn);
  // a parallel second turn finds the pool drained and 402s pre-spend.
  // Ceiling underestimate is safe (overage row); overestimate only
  // inflates the temporary hold. Fail closed: no verifiable hold, no spend.
  const promptChars = systemPrompt.length + JSON.stringify(messages).length;
  const providerCalls = forceProvider !== "openai" && TOOLS.length > 0
    ? MAX_TOOL_ROUNDS + 1 : 1;
  const outputCeiling = (providerCalls > 1 ? MAX_TOOL_ROUNDS * MAX_TOKENS : 0) +
    (supportsThinking ? MAX_TOKENS_THINKING : MAX_TOKENS);
  const ceiling = Math.max(1, Math.ceil(
    (promptChars / 3 * providerCalls / 1000) * rates.input +
    (outputCeiling / 1000) * rates.output));
  const reservation = await reserveCreditsWith(supaAdmin, {
    user_id: user.id, team_id: profileRes.data?.team_id ?? null,
    amount: ceiling, reason: "chat_usage",
    metadata: { model: modelKey, ceiling },
  }, { allowPartial: true });
  if (!reservation.ok && reservation.insufficient)
    return new Response(JSON.stringify({ error: "No credits", balance: reservation.balance ?? 0 }), {
      status: 402, headers: { ...CORS, "Content-Type": "application/json" },
    });
  if (!reservation.ok)
    return new Response(JSON.stringify({ error: "Billing temporarily unavailable. Please try again in a moment." }), {
      status: 503, headers: { ...CORS, "Content-Type": "application/json" },
    });

  const encoder = new TextEncoder();
  let inputTokens = 0, outputTokens = 0;
  // Set the moment generateCompletion() has done anything irreversible for
  // THIS attempt -- billed a tool round's tokens, or streamed real bytes to
  // the client -- so a later exception in the SAME attempt can't trigger a
  // retry that would double-bill (tool-loop tokens already added, then a
  // fresh completion's tokens added again) or hand the client a second,
  // concatenated reply after a partial one already streamed out (the plain
  // completion branch enqueues text_delta chunks live, before the stream is
  // known to have succeeded). See the catch block below.
  let hadPartialProgress = false;

  type ToolEvent = { tool: string; input: Record<string, any> };
  const toolEvents: ToolEvent[] = [];
  let toolEventsEmitted = false;

  function emitToolPrefix(controller: ReadableStreamDefaultController) {
    if (toolEventsEmitted) return;
    toolEventsEmitted = true;
    if (toolEvents.length > 0) {
      controller.enqueue(encoder.encode(TOOL_MARK + JSON.stringify(toolEvents) + TOOL_MARK));
    }
  }

  async function finalize(
    controller: ReadableStreamDefaultController,
    firstMsg: string,
    assistantReply = "",
    stopReason?: string,
    provider: "anthropic" | "openai" = "anthropic",
    actualModel: string = MODEL,
  ) {
    // A refusal, or the model's (extended-thinking) budget running out before
    // it ever emits answer text, both leave assistantReply empty with no
    // client-visible explanation otherwise -- the user just sees a dead-end
    // "(no response)" after being billed at least 1 credit. Found live
    // 2026-10-08 investigating a real user report ("no response" on a
    // confusing/garbled prompt): thinking_delta chunks were captured into
    // thinkingText, but the reasoning panel only ever gets flushed to the
    // client on the FIRST text_delta chunk (see the streaming loop below) --
    // if the model never gets that far, the client receives literally zero
    // bytes before this USAGE_MARK block. This mirrors the equivalent check
    // trial-chat/index.ts already has, broadened beyond just "refusal".
    const replyIsEmpty = !assistantReply || !assistantReply.trim();
    const responseError = replyIsEmpty
      ? (stopReason === "refusal"
          ? "Aethyro declined to answer that request."
          : stopReason === "max_tokens"
            ? "Aethyro ran out of room thinking that one through before it could answer — try asking more directly, or split it into smaller questions."
            : "Aethyro didn't generate a reply to that — try rephrasing your question.")
      : undefined;
    // A turn that delivered zero output text (refusal, thinking-budget
    // exhaustion, a dropped stream) is billed nothing -- found live
    // 2026-10-10 auditing real production data: 37 of 111 total user
    // messages across the whole product had no saved assistant reply, and
    // 12 of those had a real chat_usage charge land within 30 seconds (115
    // credits total on a conservative count). The v49 fix above only ever
    // added the client-facing `responseError` explanation; the actual
    // charge was untouched, so a user could be billed for a reply they
    // never received, with the only trace being a ledger row -- nothing in
    // `messages` to explain it after the fact. Input tokens were still
    // consumed server-side on an empty turn, but that's a cost to the
    // business to absorb, not one to pass to a user who got nothing back.
    const cost = replyIsEmpty
      ? 0
      : Math.max(
          1,
          Math.ceil((inputTokens / 1000) * rates.input + (outputTokens / 1000) * rates.output)
        );
    // Settle the pre-spend hold against actual cost (cost 0 on an empty
    // reply = full release). Release/overage rows carry the token
    // metadata; an exact-cost turn needs no second row.
    await settleReservationWith(supaAdmin, reservation, {
      user_id: user.id,
      reason: "chat_usage",
      team_id: profileRes.data?.team_id ?? null,
      metadata: { model: modelKey, input_tokens: inputTokens, output_tokens: outputTokens, provider, actual_model: actualModel, ...(freeTier ? { free_tier: true } : {}) },
    }, cost);
    const { data: newBal } = await supaAdmin.rpc("get_credit_balance", { p_user_id: user.id });

    // Only queried when a cap is actually set -- no extra RPC cost for the
    // common case of no cap. Lets the client show "X/Y this month" passively
    // after every message, not just once the hard block above fires.
    let monthlySpend: number | undefined;
    const monthlyCap = profileRes.data?.monthly_spend_cap_credits;
    if (typeof monthlyCap === "number") {
      const { data: spentNow } = await supaAdmin.rpc("get_monthly_spend", { p_user_id: user.id });
      if (typeof spentNow === "number") monthlySpend = spentNow;
    }

    // Auto-title
    let title: string | undefined;
    if (historyRaw.length === 0 && firstMsg) {
      try {
        const raw = await smallCompletion(
          `Generate a 3-6 word title for a chat starting with: "${firstMsg.slice(0, 200)}". Reply with ONLY the title, no quotes or punctuation at the end.`,
          TITLE_TOKENS,
        );
        // First line only, surrounding quotes stripped: a different model may
        // not follow "no quotes" as exactly as Haiku did.
        title = raw.split("\n")[0].replace(/^["'“”]+|["'“”]+$/g, "").trim();
      } catch {}
    }

    // Signed generation receipt: a tamper-evident record of exactly what
    // produced this reply (model, tokens, cost, retrieval/tool context),
    // the generation-side counterpart to the existing deletion receipts.
    // Built from data this function just computed itself, not anything a
    // client supplied -- create_generation_receipt only trusts this
    // service-role caller (see its own migration's comment). Awaited (not
    // fire-and-forget) so the receipt is ready to hand to the client in
    // this same response rather than a follow-up round trip.
    let receipt: { receipt_id: string; payload: unknown; signature: string } | undefined;
    if (!replyIsEmpty) {
      try {
        const { data: receiptData, error: receiptErr } = await supaAdmin.rpc("create_generation_receipt", {
          p_user_id: user.id,
          p_conversation_id: conversationId,
          p_model: modelKey,
          p_requested_model: requestedModel,
          p_input_tokens: inputTokens,
          p_output_tokens: outputTokens,
          p_credits: cost,
          p_sources: {
            tools_used: toolEvents,
            memory_context_count: memoryContextCount,
            document_context_count: documentContextCount,
            provider,
            actual_model: actualModel,
          },
        });
        if (receiptErr) console.error("chat: create_generation_receipt failed", receiptErr.message);
        else receipt = receiptData as typeof receipt;
      } catch (e) {
        console.error("chat: create_generation_receipt threw", (e as Error).message);
      }
    }

    controller.enqueue(encoder.encode(USAGE_MARK + JSON.stringify({
      balance: newBal,
      title,
      receipt,
      error: responseError,
      monthlySpend,
      monthlyCap,
      cost: {
        credits: cost,
        model: modelKey,
        requestedModel,
        freeTier,
        lockedTier,
        provider,
        actualModel,
        inputTokens,
        outputTokens,
        inputRate: rates.input,
        outputRate: rates.output,
      },
    })));

    // Low-credit warning + auto-topup (fire-and-forget)
    try {
      if (typeof newBal === "number" && newBal > 0 && newBal <= LOW_CREDIT_THRESHOLD) {
        const { data: prof } = await supaAdmin.from("profiles")
          .select("low_credit_warned_at, auto_topup_enabled").eq("id", user.id).single();
        const lastWarn = prof?.low_credit_warned_at ? new Date(prof.low_credit_warned_at) : null;
        if (!lastWarn || lastWarn < new Date(Date.now() - 86_400_000)) {
          await supaAdmin.functions.invoke("send-low-credit-email", {
            headers: { "X-Internal-Key": SERVICE_ROLE_KEY },
            body: { user_id: user.id, balance: newBal },
          });
          await supaAdmin.from("profiles").update({ low_credit_warned_at: new Date().toISOString() }).eq("id", user.id);
        }
        // Independent of the email cooldown above — auto-topup-charge has
        // its own cooldown guard (see that function) and no-ops cleanly if
        // the user hasn't actually completed setup (no saved payment method).
        if (prof?.auto_topup_enabled) {
          await supaAdmin.functions.invoke("auto-topup-charge", {
            headers: { "X-Internal-Key": SERVICE_ROLE_KEY },
            body: { user_id: user.id },
          });
        }
      } else if (typeof newBal === "number" && newBal <= 0) {
        // A single large reply (e.g. a long Opus response) can skip the
        // 1-30 warning window above entirely and land the balance at 0 or
        // negative in one shot -- found live 2026-10-05: a real account
        // went 47 -> -34 credits in one message and got zero notification
        // of any kind, ever, since low_credit_warned_at above never fires
        // once newBal is <= 0. Own cooldown column so this never competes
        // with the warning email's cooldown.
        const { data: prof } = await supaAdmin.from("profiles")
          .select("credits_depleted_warned_at").eq("id", user.id).single();
        const lastWarn = prof?.credits_depleted_warned_at ? new Date(prof.credits_depleted_warned_at) : null;
        if (!lastWarn || lastWarn < new Date(Date.now() - 86_400_000)) {
          await supaAdmin.functions.invoke("send-low-credit-email", {
            headers: { "X-Internal-Key": SERVICE_ROLE_KEY },
            body: { user_id: user.id, balance: newBal, depleted: true },
          });
          await supaAdmin.from("profiles").update({ credits_depleted_warned_at: new Date().toISOString() }).eq("id", user.id);
        }
      }
    } catch {}

    // Ongoing real-testimonial collection (fires at most once ever per
    // user): request_testimonial_if_eligible does the cheap "already
    // asked" check itself and only does the real engagement aggregate for
    // users who've never been asked, so this is a no-op lookup for the
    // overwhelming majority of calls. Awaited, not waitUntil()'d -- same
    // reasoning as the low-credit block above: finalize() is itself
    // awaited by both its call sites, so there's no isolate-freeze race to
    // guard against here.
    try {
      const { data: elig, error: eligErr } = await supaAdmin.rpc("request_testimonial_if_eligible", {
        p_user_id: user.id,
      });
      const row = Array.isArray(elig) ? elig[0] : elig;
      if (!eligErr && row?.should_send && row?.request_token) {
        await supaAdmin.functions.invoke("send-testimonial-request", {
          headers: { "X-Internal-Key": SERVICE_ROLE_KEY },
          body: { user_id: user.id, token: row.request_token },
        });
      }
    } catch {}

    // Parallel fire-and-forget: JSONB memory extraction + vector memory storage.
    // Must be handed to EdgeRuntime.waitUntil() — without it, Supabase's edge
    // runtime is free to freeze/recycle this isolate the moment controller.close()
    // returns below, silently killing this work before the embed-content calls
    // land (no error, nothing thrown — memory_embeddings just never gets a row).
    if (assistantReply) {
      const backgroundMemoryWork = (async () => {
        try {
          // 1. JSONB structured memory extraction
          const raw = await smallCompletion(`You are a memory extractor for an AI assistant. Extract NEW facts about the user from this exchange.

Known facts: ${JSON.stringify(existingMemory)}

User said: "${firstMsg.slice(0, 600)}"
Assistant replied: "${assistantReply.slice(0, 600)}"

Return a JSON object with only NEW or UPDATED fields from: name, occupation, company, location, preferences (string[]), projects (string[]), facts (string[]). Return {} if nothing new. JSON only, no explanation.`, 300);
          const match = raw.match(/\{[\s\S]*\}/);
          if (match) {
            const incoming = JSON.parse(match[0]) as Partial<UserMemory>;
            if (incoming && Object.keys(incoming).length) {
              const merged = mergeMemory(existingMemory, incoming);
              await supaAdmin.from("profiles").update({ memory: merged }).eq("id", user.id);
            }
          }
        } catch {}

        // 2. Vector memory: embed + store both turns
        if (VOYAGE_API_KEY) {
          try {
            await supaAdmin.functions.invoke("embed-content", {
              headers: { Authorization: `Bearer ${SERVICE_ROLE_KEY}` },
              body: {
                type: "memory",
                role: "user",
                content: firstMsg.slice(0, 2000),
                conversation_id: conversationId,
                user_id: user.id,
              },
            });
            await supaAdmin.functions.invoke("embed-content", {
              headers: { Authorization: `Bearer ${SERVICE_ROLE_KEY}` },
              body: {
                type: "memory",
                role: "assistant",
                content: assistantReply.slice(0, 2000),
                conversation_id: conversationId,
                user_id: user.id,
              },
            });
          } catch {}
        }
      })();
      // @ts-ignore — EdgeRuntime is a Supabase/Deno Deploy Edge Functions global,
      // not part of standard Deno types. Falls back to a plain await (blocking
      // the response) if it's ever missing, e.g. local `supabase functions serve`.
      if (typeof EdgeRuntime !== "undefined" && EdgeRuntime.waitUntil) {
        // @ts-ignore
        EdgeRuntime.waitUntil(backgroundMemoryWork);
      } else {
        await backgroundMemoryWork;
      }
    }

    controller.close();
  }

  // ── Streaming response ───────────────────────────────────────────────────────
  const stream = new ReadableStream({
    async start(controller) {
      // Shared by both failover integration points: an explicit "gpt" pick
      // (fp = "openai", forced) and the Claude-down fallback in the outer
      // catch below (fp = undefined -- completeWithFailover tries Anthropic
      // once more via the circuit breaker before actually failing to
      // OpenAI). `tools` applies to the OpenAI leg only (v58, see header):
      // the explicit "gpt" pick passes the full registry, the Claude-down
      // fallback passes only the web tools.
      async function runFailoverCompletion(fp: "openai" | undefined, tools?: Anthropic.Tool[]) {
        let fullText = "";
        let thinkingText = "";
        let thinkingEmitted = false;
        // Free accounts run the whole Terra -> Luna -> Haiku chain inside this one
        // call (forceProvider is ignored there); everyone else gets the usual
        // Anthropic-first-then-OpenAI failover or a forced OpenAI pick.
        const result = await (freeTier ? completeFreeTier : completeWithFailover)(supaAdmin, ANTHROPIC_API_KEY, OPENAI_API_KEY, {
          modelKey,
          anthropicModel: MODEL,
          system: systemPrompt,
          messages,
          maxTokens: supportsThinking ? MAX_TOKENS_THINKING : MAX_TOKENS,
          thinking: supportsThinking,
          forceProvider: fp,
          ...(tools && tools.length > 0 ? {
            tools: tools as any,
            executeTool: (name: string, input: Record<string, unknown>) =>
              executeTool({ type: "tool_use", id: "", name, input } as any),
            // A tool round has run: tokens/side effects are spent, so (like
            // the Claude loop's hadPartialProgress) no retry may re-run it.
            onToolCall: (name: string, input: Record<string, unknown>) => {
              hadPartialProgress = true;
              toolEvents.push({ tool: name, input: input as Record<string, any> });
            },
            // The tool-card prefix must precede the first answer byte.
            onFinalStart: () => emitToolPrefix(controller),
          } : {}),
          onTextDelta: (text) => {
            // backend-reviewer sweep (2026-10-18): this callback enqueues
            // real bytes to the client exactly like the plain Anthropic
            // branches above, which already set hadPartialProgress -- this
            // one didn't, which left a gap in the v56 double-bill/duplicate-
            // -reply fix: an explicit model:"gpt" pick (forceProvider=
            // "openai") that streamed partial text here and then threw would
            // leave hadPartialProgress false, so the outer catch block would
            // still retry via a second runFailoverCompletion(undefined) call
            // and stream a second reply on top of this one. Setting it here
            // closes that gap the same way the tool-loop/plain-stream
            // branches already do.
            hadPartialProgress = true;
            if (!thinkingEmitted && thinkingText) {
              controller.enqueue(encoder.encode(THINK_MARK + thinkingText + THINK_MARK));
              thinkingEmitted = true;
            }
            controller.enqueue(encoder.encode(text));
            fullText += text;
          },
          onThinkingDelta: (t) => { hadPartialProgress = true; thinkingText += t; },
        });
        if (!fullText.trim() && thinkingText && !thinkingEmitted) {
          controller.enqueue(encoder.encode(THINK_MARK + thinkingText + THINK_MARK));
        }
        inputTokens += result.inputTokens;
        outputTokens += result.outputTokens;
        return { fullText, stopReason: result.stopReason, provider: result.provider, model: result.model };
      }

      // Generates the reply (fullText/stopReason/provider/model) without ever
      // calling finalize() -- billing/receipt/notification side effects stay
      // completely out of the retry-eligible path below. Throws if generation
      // itself failed (Claude down, a tool-round error, anything before a
      // reply was produced); never throws once it has returned.
      async function generateCompletion(): Promise<{ fullText: string; stopReason: string; provider: "anthropic" | "openai"; model: string }> {
        if (forceProvider === "openai") {
          // Explicit "gpt" pick: straight to OpenAI, with the same tool
          // registry Claude gets (web search, page fetch, GitHub, Notion) run
          // through the OpenAI function-calling loop. The tool-card prefix is
          // emitted by that loop (onFinalStart); with no tools configured
          // there is nothing to prefix.
          //
          // A free account did not choose OpenAI (it is simply where free usage
          // runs), so private GitHub/Notion content stays out of the request:
          // it gets the web tools only, like the automatic Claude-down fallback.
          const openaiTools = freeTier ? BASE_TOOLS : TOOLS;
          if (openaiTools.length === 0) emitToolPrefix(controller);
          return await runFailoverCompletion("openai", openaiTools);
        }

        if (TOOLS.length > 0) {
          for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
            const r = await anthropic.messages.create({
              model: MODEL,
              max_tokens: MAX_TOKENS,
              system: systemPrompt,
              messages,
              tools: TOOLS,
              tool_choice: { type: "auto" },
            });
            inputTokens += r.usage.input_tokens;
            outputTokens += r.usage.output_tokens;
            hadPartialProgress = true;

            if (r.stop_reason !== "tool_use") {
              emitToolPrefix(controller);
              const text = r.content.filter(b => b.type === "text").map(b => (b as any).text).join("");
              controller.enqueue(encoder.encode(text));
              return { fullText: text, stopReason: r.stop_reason, provider: "anthropic", model: MODEL };
            }

            const toolResults: Anthropic.ToolResultBlockParam[] = [];
            for (const blk of r.content) {
              if (blk.type !== "tool_use") continue;
              const result = await executeTool(blk);
              toolEvents.push({ tool: blk.name, input: blk.input as Record<string, any> });
              toolResults.push({ type: "tool_result", tool_use_id: blk.id, content: result });
            }

            messages = [
              ...messages,
              { role: "assistant", content: r.content },
              { role: "user", content: toolResults },
            ];
          }
        }

        emitToolPrefix(controller);

        const finalStream = anthropic.messages.stream({
          model: MODEL,
          max_tokens: supportsThinking ? MAX_TOKENS_THINKING : MAX_TOKENS,
          system: systemPrompt,
          messages,
          ...(supportsThinking ? { thinking: { type: "adaptive", display: "summarized" } } : {}),
        } as any);

        let fullText = "";
        let thinkingText = "";
        let thinkingEmitted = false;

        for await (const chunk of finalStream) {
          if (chunk.type === "content_block_delta") {
            hadPartialProgress = true;
            if (chunk.delta.type === "thinking_delta") {
              thinkingText += chunk.delta.thinking;
            } else if (chunk.delta.type === "text_delta") {
              if (!thinkingEmitted && thinkingText) {
                controller.enqueue(encoder.encode(THINK_MARK + thinkingText + THINK_MARK));
                thinkingEmitted = true;
              }
              controller.enqueue(encoder.encode(chunk.delta.text));
              fullText += chunk.delta.text;
            }
          }
        }

        const finalMsg = await finalStream.finalMessage();
        inputTokens += finalMsg.usage.input_tokens;
        outputTokens += finalMsg.usage.output_tokens;

        // Extended-thinking budget exhausted before the model ever reached a
        // text_delta chunk -- thinkingEmitted never fires in the loop above,
        // so the client would otherwise receive zero bytes and no visibility
        // into what happened. Flush it now so the reasoning panel still shows.
        if (!fullText.trim() && thinkingText && !thinkingEmitted) {
          controller.enqueue(encoder.encode(THINK_MARK + thinkingText + THINK_MARK));
        }

        return { fullText, stopReason: finalMsg.stop_reason, provider: "anthropic", model: MODEL };
      }

      let result: { fullText: string; stopReason: string; provider: "anthropic" | "openai"; model: string } | null = null;
      try {
        result = await generateCompletion();
      } catch (e) {
        // generateCompletion() threw -- most commonly a real Claude outage,
        // but any exception from that branch (a tool-round error, anything
        // before a reply was produced) lands here too. Retry once via the
        // shared failover module -- which itself gives Anthropic one more try
        // (tools-free; covers a tool-specific/transient error, not just a real
        // outage) before actually failing over to OpenAI. The OpenAI leg gets
        // the WEB tools only (web_search / fetch_url): their inputs are
        // already public-web queries. The GitHub/Notion connector tools are
        // deliberately withheld here, because this path was not chosen by the
        // user -- private repo or Notion content should only reach OpenAI
        // when the user explicitly picks "GPT". Skipped entirely for an image
        // attachment, which the OpenAI path would otherwise silently drop
        // rather than error on (see hasImageAttachment above) -- better a
        // clear error than a billed answer that never saw what was attached.
        // Also skipped if THIS attempt already made partial progress
        // (hadPartialProgress) -- a tool round's tokens already landed in
        // inputTokens/outputTokens, or real text/thinking bytes already
        // streamed to the client, before the exception. Retrying here would
        // either double-count those tokens against the retry's own tokens
        // (finalize() bills off the combined running total) or hand the
        // client a second, concatenated reply glued onto a truncated first
        // one -- a clean error is strictly better than either.
        console.error("chat: completion generation failed, retrying tools-free via failover:", e instanceof Error ? e.message : String(e));
        try {
          // A free account's first call already ran the whole failsafe chain
          // (every provider, each with its own timeout), so a second pass here
          // would only repeat the same failures and double the wait.
          if (hasImageAttachment || hadPartialProgress || freeTier) throw e;
          if (BASE_TOOLS.length === 0) emitToolPrefix(controller);
          result = await runFailoverCompletion(undefined, BASE_TOOLS);
        } catch (e2) {
          // The raw provider error stays in the logs; the user gets a plain
          // statement. Nothing was billed: finalize() (the only ledger write)
          // never ran for this turn.
          console.error("chat: reply failed, nothing billed:", e2 instanceof Error ? e2.message : String(e2));
          // Full release of the hold: a failed turn bills nothing, exactly
          // as before reserve/settle (finalize never ran on this path).
          await settleReservationWith(supaAdmin, reservation, {
            user_id: user.id, reason: "chat_usage",
            team_id: profileRes.data?.team_id ?? null,
            metadata: { model: modelKey, failed: true },
          }, 0);
          try {
            controller.enqueue(encoder.encode(USAGE_MARK + JSON.stringify({ error: "We couldn't get a reply just now. You weren't charged — please try again in a moment." })));
          } catch {}
          controller.close();
          return;
        }
      }

      // finalize() runs exactly once per turn, outside the retry boundary
      // above -- deliberately. A disconnecting client (tab closed, page
      // navigation) makes controller.enqueue() inside finalize() throw
      // *after* the credit_ledger charge has already landed; if finalize()
      // lived inside the try/catch above, that would have looked like "the
      // completion failed" and triggered a second full completion AND a
      // second charge for the same turn. A failure here is real and worth
      // fixing, but it must never retry the whole turn.
      try {
        // result is always non-null here: the only path that leaves it null
        // (e2 above) returns before this line is ever reached.
        await finalize(controller, message, result!.fullText, result!.stopReason, result!.provider, result!.model);
      } catch (e3) {
        console.error("chat: finalize() threw after a successful completion -- not retrying (would double-bill/duplicate the reply):", e3 instanceof Error ? e3.message : String(e3));
        try { controller.close(); } catch {}
      }
    },
  });

  return new Response(stream, {
    headers: {
      ...CORS,
      "Content-Type": "text/plain; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "no-cache",
    },
  });
});
