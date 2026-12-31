// run-routines v10 — today's UTC date is now part of the routine system prompt (both the
// Claude and OpenAI paths), so date-sensitive prompts stop answering from stale sources.
// run-routines v9 — OpenAI failover. If Anthropic is unavailable (out of credits, an
// outage, or the shared provider_health circuit is open) the routine now runs on OpenAI
// instead of failing: same prompt, same web_search tool, same billing (summed tokens at the
// routine's own Claude tier rate). Previously a routine had no fallback at all, so an
// unfunded Anthropic account silently stopped every scheduled routine. The credit_ledger
// row now carries metadata {provider, model, input_tokens, output_tokens}.
// run-routines v5 — real web_search tool access, closing a real customer
// -impact bug `growth` found 2026-11-02 (CLAUDE.md Pending, PR #206): this
// function had zero tool access at all, unlike chat/index.ts's proven
// Tavily-backed web_search -- a "Daily Briefing"-shaped routine prompt
// reliably produced stale/recycled "news" dressed up as current, because
// the model had no live data source and just pattern-completed from
// training. Mirrors chat's tool shape deliberately closely (same Tavily
// /search endpoint, same api_key-in-body auth -- NOT a Bearer header,
// which this project's Tavily key rejects for /search specifically -- see
// CLAUDE.md's TAVILY_API_KEY history), gated on TAVILY_API_KEY same as
// chat. Scoped to web_search only -- no fetch_url/crawl_site/GitHub/
// Notion: this function has no per-user integration-token plumbing the
// way chat does, and the one real bug this closes only ever needed
// current web results, not page-reading or crawling. The tool is offered
// unconditionally on every routine (same as chat always offering
// web_search when TAVILY_API_KEY is set) rather than only on prompts that
// look news-dependent -- simpler, and the model itself decides whether to
// actually call it via tool_choice:"auto", so a routine that doesn't need
// search just never calls it (verified live, see CLAUDE.md). Billing is
// unaffected structurally: cost was already computed from real
// msg.usage.input_tokens/output_tokens (never a hardcoded flat rate,
// despite landing on the 1-credit floor for every real routine run so
// far) -- a tool round's extra tokens are now summed across every
// Anthropic call in the loop before the cost formula runs, so a
// search-using routine is billed for the real extra tokens it consumes,
// not silently undercharged.
// run-routines v4 — visible missed-run history + a real notification on
// skip, closing the trust gap real pre-launch feedback flagged: an
// empty-balance skip previously only overwrote last_result with a
// one-line note nobody saw unless they opened the app, with zero
// notification and no way to tell "ran fine 10 times, skipped once" from
// "has never worked." Every attempt (completed/skipped_no_credits/error)
// now also writes a row to the new routine_run_log table (see its own
// migration) so the UI can show real history, not just the latest
// last_result. On a credit skip specifically, if the routine has
// email_on_result = true, send-routine-result-email now also fires with
// skipped:true -- the same opt-in a user already set to hear about
// results now also tells them when a run didn't happen and why.
// run-routines v3 — the return-visit hook: after a successful run, if the
// routine has email_on_result = true, invokes send-routine-result-email so
// the owner gets a short summary instead of the result sitting silently
// in the Routines tab. Also: this file's own "Invoked by pg_cron every 15
// minutes" claim below was false until 2026-10-06 -- no pg_cron job ever
// actually called this function (confirmed live via `select * from
// cron.job`, which listed 5 jobs, none targeting run-routines), meaning
// every routine in this product could only ever run via a manual "Run
// now" click, a webhook trigger, or a routine chain, never on its own
// schedule. Fixed with migration 20261006020100_schedule_run_routines_cron.sql.
// v2 — Scheduled agent routine executor
// Invoked by pg_cron every 15 minutes (or manually from the dashboard/frontend).
// Queries user_routines where enabled=true and next_run_at <= now(),
// runs each routine with Claude, stores result, advances next_run_at.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2?target=deno";
import Anthropic from "https://esm.sh/@anthropic-ai/sdk@0.24.3?target=deno";
import {
  OPENAI_MODEL_MAP, runWithOpenAIFailover, completeWithLuna,
  FREE_TIER_LUNA_MODEL, FREE_TIER_FIRST_RESPONSE_MS, FREE_CHAIN_KEYS,
  type ModelKey,
} from "../_shared/failover.ts";
import { hasPurchased } from "../_shared/freetier.ts";
import { reserveCreditsWith, settleReservationWith, type Reservation } from "../_shared/billing.ts";
import { runOpenAIToolLoop } from "../_shared/openai_tools.ts";
import { validateRoutinePrompt } from "../_shared/task-limit.ts";
import { maybeTriggerLowCredit } from "../_shared/low-credit-trigger.ts";
import { ROUTINE_SCAN_COLUMNS, ROUTINE_SCAN_LIMIT } from "../_shared/routine-scan.ts";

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

const SUPABASE_URL      = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY  = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANTHROPIC_API_KEY = Deno.env.get("ANTHROPIC_API_KEY")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const TAVILY_API_KEY    = Deno.env.get("TAVILY_API_KEY");
const OPENAI_API_KEY    = Deno.env.get("OPENAI_API_KEY"); // optional -- unset just means no OpenAI failover

const MODEL_MAP: Record<string, string> = {
  haiku:  "claude-haiku-4-5-20251001",
  sonnet: "claude-sonnet-5",
  opus:   "claude-opus-5-5",
};
const CREDIT_RATES: Record<string, { input: number; output: number }> = {
  haiku:  { input: 0.08,  output: 0.40 },
  sonnet: { input: 0.30,  output: 1.50 },
  opus:   { input: 1.50,  output: 7.50 },
};

// ── Web search (mirrors chat/index.ts's executeWebSearch exactly) ──────────
// Tavily's /search endpoint, api_key in the JSON body -- NOT a Bearer
// header, which this project's Tavily key rejects for /search specifically
// (confirmed live, see CLAUDE.md's TAVILY_API_KEY history). Copied
// deliberately close to verbatim from the proven chat implementation
// rather than re-derived from Tavily's docs.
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

// Offered on every routine when TAVILY_API_KEY is set, same as chat always
// offering web_search regardless of message content -- the model decides
// whether to actually call it via tool_choice:"auto", so a routine whose
// prompt doesn't need current info just never invokes it (verified live,
// see CLAUDE.md). Scoped to web_search only -- see this file's v5 header
// comment for why fetch_url/crawl_site/GitHub/Notion aren't included here.
const TOOLS: Anthropic.Tool[] = TAVILY_API_KEY
  ? [{
      name: "web_search",
      description: "Search the web for current, up-to-date information. Use proactively for questions about recent news, events, prices, scores, weather, release dates, or anything else where real documented data beats general reasoning. Answer from knowledge for timeless facts.",
      input_schema: {
        type: "object" as const,
        properties: { query: { type: "string", description: "Concise, specific search query" } },
        required: ["query"],
      },
    }]
  : [];
const MAX_TOOL_ROUNDS = 4;
// A function, not a const: it carries TODAY'S date, so "most recent" / "last 24 hours"
// prompts and web_search queries anchor to the real date instead of the model's
// training cutoff (found live 2026-11-08: a "most recent World Cup" routine answered
// with a 2022 source when a 2026 result existed). chat got the same line 2026-11-08.
function routineSystem(): string {
  return "You are Aethyro, a scheduled AI assistant. Produce a concise, useful result for the user's routine task. Use markdown. Be direct and actionable." +
    ` Today's date is ${new Date().toISOString().slice(0, 10)} (UTC).`;
}

// Runs one routine's completion, looping through tool-use rounds (if
// TOOLS is non-empty) exactly like chat's generateCompletion: the model
// requests web_search, this calls Tavily, feeds the result back, and the
// loop continues until the model produces a final text reply or
// MAX_TOOL_ROUNDS is exhausted (in which case one last call, with no
// tools, forces a text answer). Token usage is accumulated across every
// call in the loop so the caller's cost computation reflects the real
// total, including any tool round(s).
async function runRoutineCompletion(
  anthropic: Anthropic,
  model: string,
  promptText: string,
  // Caller-owned accumulator, updated after EVERY API call: if a later call throws, the
  // caller still knows what was consumed so far (it is recorded in routine_run_log's
  // detail as absorbed cost, not billed -- same "nothing delivered, nothing charged"
  // rule as chat's empty-reply handling). Previously the counters were locals and an
  // exception lost them without a trace.
  usage: { inputTokens: number; outputTokens: number },
): Promise<{ resultText: string; inputTokens: number; outputTokens: number }> {
  let messages: any[] = [{ role: "user", content: promptText }];
  const system = routineSystem();

  if (TOOLS.length > 0) {
    for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
      const r = await anthropic.messages.create({
        model,
        max_tokens: 1500,
        system,
        messages,
        tools: TOOLS,
        tool_choice: { type: "auto" },
      });
      usage.inputTokens += r.usage.input_tokens;
      usage.outputTokens += r.usage.output_tokens;

      if (r.stop_reason !== "tool_use") {
        const resultBlock = r.content.find((b) => b.type === "text") as any;
        return { resultText: resultBlock?.text || "Routine completed.", inputTokens: usage.inputTokens, outputTokens: usage.outputTokens };
      }

      const toolResults: any[] = [];
      for (const blk of r.content) {
        if (blk.type !== "tool_use") continue;
        let result = "Tool execution failed or not supported.";
        try {
          if (blk.name === "web_search") {
            result = await executeWebSearch((blk.input as any).query || "");
          }
        } catch (e) {
          result = `Tool error: ${(e as Error).message}`;
        }
        toolResults.push({ type: "tool_result", tool_use_id: blk.id, content: result });
      }

      messages = [...messages, { role: "assistant", content: r.content }, { role: "user", content: toolResults }];
    }
  }

  // No tools configured, or MAX_TOOL_ROUNDS exhausted still requesting a tool: one
  // final call must force a text reply. Found 2026-11-06 (live test): the old shape --
  // a history full of tool_use/tool_result blocks but NO `tools` parameter -- came back
  // without usable text, so the user got the "Routine completed." fallback after paying
  // for every round. Now the tool definitions stay (the history references them) but
  // calling them is forbidden with tool_choice "none", and the same user turn tells the
  // model the budget is spent and it must answer from what it already found.
  const toolsWereUsed = TOOLS.length > 0 && messages.length > 1;
  if (toolsWereUsed) {
    const last = messages[messages.length - 1];
    if (last?.role === "user" && Array.isArray(last.content)) {
      messages = [...messages.slice(0, -1), {
        role: "user",
        content: [...last.content, {
          type: "text",
          text: "Your tool budget is used up. Do not call any more tools. Write the final result now, using what you have already found; if something could not be found, say so plainly.",
        }],
      }];
    }
  }
  const final = await anthropic.messages.create({
    model,
    max_tokens: 1500,
    system,
    messages,
    ...(toolsWereUsed ? { tools: TOOLS, tool_choice: { type: "none" } } : {}),
  } as any);
  usage.inputTokens += final.usage.input_tokens;
  usage.outputTokens += final.usage.output_tokens;
  const resultBlock = final.content.find((b: any) => b.type === "text") as any;
  return { resultText: resultBlock?.text || "Routine completed.", inputTokens: usage.inputTokens, outputTokens: usage.outputTokens };
}

// OpenAI twin of runRoutineCompletion, used when Anthropic is unavailable (out of
// credits, an outage, circuit open). Same prompt, same web_search tool and
// executor, same tool-round budget (then a forced-text answer, so an exhausted
// budget still yields a written result). Billing is unchanged: the caller bills the
// summed tokens at the ROUTINE'S OWN Claude tier rate, whichever provider answered
// (same parity decision as chat -- see _shared/failover.ts for the model/price match).
async function runRoutineCompletionOpenAI(
  modelKey: ModelKey,
  promptText: string,
  usage: { inputTokens: number; outputTokens: number },
  // Free-tier chain only: a first-response timeout, and "an empty reply is a
  // failed step, not the 'Routine completed.' fallback" so the chain moves on.
  chain?: { firstResponseTimeoutMs: number },
): Promise<{ resultText: string; inputTokens: number; outputTokens: number }> {
  const r = await runOpenAIToolLoop({
    apiKey: OPENAI_API_KEY!,
    model: OPENAI_MODEL_MAP[modelKey],
    system: routineSystem(),
    messages: [{ role: "user", content: promptText }],
    tools: TOOLS as any,
    executeTool: async (name, input) =>
      name === "web_search" ? await executeWebSearch(String(input.query ?? "")) : "Tool execution failed or not supported.",
    maxTokens: 3000, // includes hidden reasoning tokens, hence above the Claude path's 1500
    maxRounds: MAX_TOOL_ROUNDS,
    ...(chain ? { firstResponseTimeoutMs: chain.firstResponseTimeoutMs } : {}),
    onTextDelta: () => {},
  });
  if (chain && !r.fullText.trim()) throw new Error("OpenAI returned an empty routine result");
  usage.inputTokens += r.inputTokens;
  usage.outputTokens += r.outputTokens;
  return { resultText: r.fullText.trim() || "Routine completed.", inputTokens: usage.inputTokens, outputTokens: usage.outputTokens };
}

// Free-tier chain step 2: gpt-6-luna as a plain completion (no web_search). A
// routine that needed live data will say so rather than pretend, because the
// system prompt below tells it the tool is unavailable.
async function runRoutineCompletionLuna(
  promptText: string,
  usage: { inputTokens: number; outputTokens: number },
): Promise<{ resultText: string; inputTokens: number; outputTokens: number }> {
  const r = await completeWithLuna({
    apiKey: OPENAI_API_KEY!,
    system: routineSystem() +
      " The web_search tool is NOT available for this run. If the task needs current or live information, say plainly that you could not look it up instead of answering from memory as if it were current.",
    user: promptText,
    maxTokens: 1500,
  });
  usage.inputTokens += r.inputTokens;
  usage.outputTokens += r.outputTokens;
  return { resultText: r.text, inputTokens: usage.inputTokens, outputTokens: usage.outputTokens };
}

// Chained routines re-invoke this function internally after each successful
// step (same Authorization: Bearer <service-role-key> pattern webhook-routine-
// trigger already uses). This caps how many hops a single external trigger
// can cause — the DB's own trg_enforce_routine_chain already rejects a true
// cycle at write time, this is just a runtime backstop against anything that
// slips past it (or a long legitimate chain looping credits away).
const MAX_CHAIN_DEPTH = 5;

// ── cron-expression → next Date ──────────────────────────────────────────────
// Minimal 5-field cron parser: minute hour dom month dow
// Returns next firing time at least 1 minute from now.
function nextCronDate(expr: string, from: Date = new Date()): Date {
  const parts = expr.trim().split(/\s+/);
  if (parts.length !== 5) {
    return new Date(from.getTime() + 3_600_000);
  }
  const [minPart, hourPart, domPart, monPart, dowPart] = parts;

  function matches(val: number, part: string): boolean {
    if (part === "*") return true;
    if (part.startsWith("*/")) {
      const step = parseInt(part.slice(2));
      return val % step === 0;
    }
    return part.split(",").some(p => {
      const [a, b] = p.split("-").map(Number);
      return b !== undefined ? val >= a && val <= b : val === a;
    });
  }

  const candidate = new Date(from.getTime() + 60_000);
  candidate.setSeconds(0, 0);

  for (let m = 0; m < 525_960; m++) {
    if (
      matches(candidate.getUTCMinutes(), minPart) &&
      matches(candidate.getUTCHours(), hourPart) &&
      matches(candidate.getUTCDate(), domPart) &&
      matches(candidate.getUTCMonth() + 1, monPart) &&
      matches(candidate.getUTCDay(), dowPart)
    ) {
      return candidate;
    }
    candidate.setUTCMinutes(candidate.getUTCMinutes() + 1);
  }

  return new Date(from.getTime() + 3_600_000);
}

// ── Main handler ──────────────────────────────────────────────────────────────

serve(async (req) => {
  const CORS = corsHeadersFor(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST")
    return new Response("Method Not Allowed", { status: 405, headers: CORS });

  const authHeader = req.headers.get("Authorization") || "";
  const jwt = authHeader.replace(/^Bearer\s+/, "");

  const supaAdmin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

  // If user JWT (not the service-role key): only run that user's due routines
  let userFilter: string | null = null;
  if (jwt && jwt !== SERVICE_ROLE_KEY) {
    const supaUser = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: `Bearer ${jwt}` } },
    });
    const { data: { user } } = await supaUser.auth.getUser();
    if (user) userFilter = user.id;
  }

  // Parse optional body for single routine trigger / chained-step context
  let singleRoutineId: string | null = null;
  let chainContext: string | null = null;
  let chainDepth = 0;
  try {
    const body = await req.json();
    singleRoutineId = body?.routine_id || null;
    chainContext = typeof body?.chain_context === "string" ? body.chain_context : null;
    chainDepth = Number.isInteger(body?.chain_depth) ? body.chain_depth : 0;
  } catch { /* no body or non-JSON from pg_cron — fine */ }

  // ── Caller-identity guard (2026-11-07, found by the site-guardian exploit probe) ──
  // verify_jwt=true only proves the bearer is *some* valid Supabase JWT -- and the
  // public anon key (embedded in client JS) is one. With the anon key,
  // getUser() resolves no user, so userFilter stays null; before this guard a body
  // {routine_id} then matched purely on id, so anyone holding the anon key could
  // run -- and bill to its owner -- any enabled routine whose id they knew (ids of
  // PUBLISHED routines are anon-readable), and chain_context was prepended to the
  // prompt of every due routine. Legitimate callers:
  //   * pg_cron:             anon key, body {} (no routine_id)  -> scheduled path, allowed
  //   * "Run now" button:    the user's own session JWT         -> userFilter set, allowed
  //   * chained steps / webhook-routine-trigger: service-role key -> allowed
  // So an EXPLICIT routine run needs a real user or the service role, and the
  // internal-only chain fields are honored only from the service role.
  const isServiceCaller = jwt === SERVICE_ROLE_KEY;
  if (singleRoutineId && !isServiceCaller && !userFilter) {
    return new Response(JSON.stringify({ error: "Authentication required to run a specific routine" }), {
      status: 401, headers: { ...CORS, "Content-Type": "application/json" },
    });
  }
  if (!isServiceCaller) { chainContext = null; chainDepth = 0; }

  // Fetch due routines
  // When running a specific routine on demand, skip the schedule filter.
  // The due scan is bounded oldest-first (see _shared/routine-scan.ts):
  // unordered+unlimited, PostgREST max-rows truncates arbitrarily and the
  // serial loop below can outlive the wall clock after claims have
  // already advanced next_run_at. Remainder stays due for the next tick.
  let query = supaAdmin
    .from("user_routines")
    .select(ROUTINE_SCAN_COLUMNS)
    .eq("enabled", true);

  if (!singleRoutineId) {
    query = query
      .or(`next_run_at.is.null,next_run_at.lte.${new Date().toISOString()}`)
      .order("next_run_at", { ascending: true, nullsFirst: true })
      .order("created_at", { ascending: true })
      .limit(ROUTINE_SCAN_LIMIT + 1); // +1 sentinel: proves a deferred backlog exists
  }

  if (userFilter)      query = query.eq("user_id", userFilter);
  if (singleRoutineId) query = query.eq("id", singleRoutineId);

  const { data: routines, error } = await query;
  if (error) {
    // Fail loud: nothing is claimed yet, so every due routine stays due
    // for the next tick. Returning {ran:0} here made a DB failure
    // indistinguishable from "nothing due" to cron/monitoring.
    console.error("run-routines: due scan failed", error.message);
    return new Response(JSON.stringify({ error: "routine scan failed" }), {
      status: 503, headers: { ...CORS, "Content-Type": "application/json" },
    });
  }
  // Exactly ROUTINE_SCAN_LIMIT due defers nothing; only the sentinel
  // row proves a backlog. It is sliced off before the loop, so it is
  // never claimed, run, or billed — it stays due for the next tick.
  const scanDeferred = !singleRoutineId && (routines?.length ?? 0) > ROUTINE_SCAN_LIMIT;
  const dueRoutines = scanDeferred ? routines!.slice(0, ROUTINE_SCAN_LIMIT) : (routines ?? []);
  if (!dueRoutines.length) {
    return new Response(JSON.stringify({ ran: 0, deferred: false }), {
      headers: { ...CORS, "Content-Type": "application/json" },
    });
  }
  if (scanDeferred) {
    console.warn("run-routines: due backlog deferred to next tick");
  }

  const anthropic = new Anthropic({ apiKey: ANTHROPIC_API_KEY });
  const results: { id: string; name: string; status: string }[] = [];

  for (const routine of dueRoutines) {
    let modelKey = ["haiku", "sonnet", "opus"].includes(routine.model) ? routine.model : "haiku";
    let model = MODEL_MAP[modelKey];
    let rates = CREDIT_RATES[modelKey];
    let freeTier = false; // set after the billing preflight (free accounts: Haiku rate, OpenAI only)

    // Tokens consumed so far by this routine's API calls (see runRoutineCompletion).
    const usage = { inputTokens: 0, outputTokens: 0 };
    // Pre-spend credit hold (see reserve block below); catch full-releases
    // it if the run fails unsettled, so a failed run stays unbilled.
    let reservation: Reservation | null = null;
    let reservationSettled = false;
    let routineTeamId: string | null = null; // for catch-path release (profile is try-scoped)

    try {
      // ── Atomic claim of a SCHEDULED run (2026-11-06) ─────────────────────
      // Due routines are selected up front and then processed serially with no
      // lock, so overlapping invocations (a tick that outlasts the 15-minute
      // cron interval, a retry, two callers) could each run -- and bill -- the
      // same routine. Claim it first with a compare-and-swap on next_run_at: the
      // UPDATE only matches while next_run_at is still the value we read, so
      // exactly one caller wins and advances the slot. Semantics are now
      // AT-MOST-ONCE per scheduled slot: a run killed after the claim misses that
      // slot (visible: no routine_run_log row for it) instead of re-running and
      // risking a double bill. A claim *error* (DB blip) skips without advancing,
      // so the routine stays due and the next tick retries it.
      // Explicit runs (routine_id in the body: "Run now", webhooks, chained steps)
      // are not schedule-driven and are not claimed here.
      if (!singleRoutineId) {
        let claimQ = supaAdmin.from("user_routines")
          .update({ next_run_at: nextCronDate(routine.schedule).toISOString() })
          .eq("id", routine.id)
          .eq("enabled", true);
        claimQ = routine.next_run_at == null
          ? claimQ.is("next_run_at", null)
          : claimQ.eq("next_run_at", routine.next_run_at);
        const { data: claimed, error: claimErr } = await claimQ.select("id");
        if (claimErr) {
          console.error("run-routines: claim failed, leaving routine due for the next tick", routine.id, claimErr.message);
          results.push({ id: routine.id, name: routine.name, status: "skipped_claim_error" });
          continue;
        }
        if (!claimed?.length) {
          results.push({ id: routine.id, name: routine.name, status: "skipped_already_claimed" });
          continue;
        }
      }

      // Credit check — treat null balance (new user, no ledger rows) as 0
      const { data: rawBalance, error: balanceErr } = await supaAdmin.rpc("get_credit_balance", {
        p_user_id: routine.user_id,
      });
      const { data: routineProfile, error: profileErr } = await supaAdmin
        .from("profiles").select("team_id, monthly_spend_cap_credits").eq("id", routine.user_id).single();
      // Fail closed (2026-11-06): get_credit_balance() coalesces to 0, so an
      // error or non-number means the preflight failed -- never run the
      // routine, and never mislabel it "skipped_no_credits". Throwing lands in
      // the per-routine catch below, which records status 'error' (this slot is
      // missed and visible in routine_run_log, not silently run unbilled).
      if (balanceErr || profileErr || !routineProfile || typeof rawBalance !== "number") {
        throw new Error(`Billing preflight failed: ${balanceErr?.message ?? profileErr?.message ?? "invalid state"}`);
      }

      // Free tier (2026-11-08): no purchase by this user or their team => Haiku
      // billing rate, served by OpenAI only (never the Anthropic account). A
      // lookup error fails closed, same as the preflight above.
      routineTeamId = routineProfile.team_id ?? null;
      const purchaseCheck = await hasPurchased(supaAdmin, routine.user_id, routineProfile.team_id);
      if (!purchaseCheck.ok) throw new Error(`Billing preflight failed: purchase lookup: ${purchaseCheck.error}`);
      freeTier = !purchaseCheck.purchased;
      if (freeTier && modelKey !== "haiku") {
        modelKey = "haiku";
        model = MODEL_MAP.haiku;
        rates = CREDIT_RATES.haiku;
      }
      let balance = rawBalance;
      // Monthly spend cap (opt-in, NULL = off): skip like a no-credits run,
      // with its own status so it is distinguishable in routine_run_log.
      if (typeof routineProfile?.monthly_spend_cap_credits === "number") {
        const { data: spentSoFar, error: spendErr } = await supaAdmin.rpc("get_monthly_spend", { p_user_id: routine.user_id });
        if (spendErr || typeof spentSoFar !== "number") {
          throw new Error(`Billing preflight failed: ${spendErr?.message ?? "non-numeric monthly spend"}`);
        }
        const spent = spentSoFar;
        if (spent >= routineProfile.monthly_spend_cap_credits) {
          const { error: capUpdErr } = await supaAdmin.from("user_routines").update({
            last_run_at:  new Date().toISOString(),
            next_run_at:  nextCronDate(routine.schedule).toISOString(),
            last_result:  `⚠️ Skipped — monthly spend cap reached (${spent} of ${routineProfile.monthly_spend_cap_credits} credits this month).`,
          }).eq("id", routine.id);
          if (capUpdErr) console.error("run-routines: user_routines update failed (monthly-cap skip)", routine.id, capUpdErr.message);
          const { error: capLogErr } = await supaAdmin.from("routine_run_log").insert({
            routine_id: routine.id,
            user_id:    routine.user_id,
            status:     "skipped_monthly_cap",
            detail:     "Monthly spend cap reached",
          });
          if (capLogErr) console.error("run-routines: routine_run_log insert failed", capLogErr.message);
          results.push({ id: routine.id, name: routine.name, status: "skipped_monthly_cap" });
          continue;
        }
      }
      // Prompt bound (2026-12-28 draft): prompt is frontend-inserted with
      // no cap and re-runs every cron slot; reserve is partial. Over-cap
      // skips like no-credits (schedule already claimed, no spend).
      const promptVerdict = validateRoutinePrompt(routine.prompt, chainContext);
      if (!promptVerdict.ok) {
        const { error: promptUpdErr } = await supaAdmin.from("user_routines").update({
          last_run_at:  new Date().toISOString(),
          next_run_at:  nextCronDate(routine.schedule).toISOString(),
          last_result:  `⚠️ Skipped — ${promptVerdict.error}. Shorten the routine prompt and run again.`,
        }).eq("id", routine.id);
        if (promptUpdErr) console.error("run-routines: user_routines update failed (prompt skip)", routine.id, promptUpdErr.message);
        const { error: logErr } = await supaAdmin.from("routine_run_log").insert({
          routine_id: routine.id,
          user_id:    routine.user_id,
          status:     "skipped_prompt_too_long",
          detail:     promptVerdict.error,
        });
        if (logErr) console.error("run-routines: routine_run_log insert failed", logErr.message);
        results.push({ id: routine.id, name: routine.name, status: "skipped_prompt_too_long" });
        continue;
      }

      // Run the routine prompt — when this run is a chained step, prepend
      // the previous routine's output so the model can build on it instead
      // of starting cold. (Defined before the reserve: ceiling needs it.)
      const promptText = chainContext
        ? `Context from the previous step in this routine chain:\n${chainContext}\n\n---\n\nYour task:\n${routine.prompt}`
        : routine.prompt;

      // Reserve/settle (2026-12-28 draft): hold credits BEFORE provider
      // spend so parallel runs (cron + Run now + webhook + chain, or a
      // concurrent chat turn) can't jointly overdraw — each used to pass
      // balance>0, then charge post-hoc. Partial hold = min(ceiling,
      // balance): solo low-balance behavior is unchanged (settle overage
      // can still overdraw one run, as today); a parallel run finds the
      // pool drained. Ceiling: prompt re-sent each tool round; output
      // 3000/call covers OpenAI reasoning (Claude caps at 1500). Fail
      // closed: RPC error = no spend; insufficient (drained since the
      // balance read) falls into the skipped_no_credits path below.
      if (balance > 0) {
        const providerCalls = TOOLS.length > 0 ? MAX_TOOL_ROUNDS + 1 : 1;
        const ceiling = Math.max(1, Math.ceil(
          (promptText.length / 3 * providerCalls / 1000) * rates.input +
          (providerCalls * 3000 / 1000) * rates.output));
        reservation = await reserveCreditsWith(supaAdmin, {
          user_id: routine.user_id, team_id: routineProfile.team_id ?? null,
          amount: ceiling, reason: "routine",
          metadata: { routine_id: routine.id, model: modelKey, ceiling },
        }, { allowPartial: true });
        if (!reservation.ok && reservation.insufficient) {
          reservation = null;
          balance = 0;
        } else if (!reservation.ok) {
          throw new Error("Billing preflight failed: credit reserve unavailable");
        }
      }
      if (balance <= 0) {
        const { error: noCredUpdErr } = await supaAdmin.from("user_routines").update({
          last_run_at:  new Date().toISOString(),
          next_run_at:  nextCronDate(routine.schedule).toISOString(),
          last_result:  "⚠️ Skipped — no credits.",
        }).eq("id", routine.id);
        if (noCredUpdErr) console.error("run-routines: user_routines update failed (no-credits skip)", routine.id, noCredUpdErr.message);
        const { error: logErr } = await supaAdmin.from("routine_run_log").insert({
          routine_id: routine.id,
          user_id:    routine.user_id,
          status:     "skipped_no_credits",
          detail:     "No credits remaining",
        });
        if (logErr) console.error("run-routines: routine_run_log insert failed", logErr.message);
        // Same opt-in that gets you a result email now also tells you when
        // a run didn't happen and why -- previously this was a fully silent
        // skip with no notification of any kind.
        if (routine.email_on_result) {
          try {
            const { error: skipEmailErr } = await supaAdmin.functions.invoke("send-routine-result-email", {
              headers: { "X-Internal-Key": SERVICE_ROLE_KEY },
              body: { user_id: routine.user_id, routine_id: routine.id, routine_name: routine.name, skipped: true, reason: "no_credits" },
            });
            if (skipEmailErr) console.error("run-routines: skip-notification invoke failed", skipEmailErr.message);
          } catch (emailErr) {
            console.error("run-routines: skip-notification invoke failed", (emailErr as Error).message);
          }
        }
        // Depleted warning + auto-topup rescue parity (2026-12-28):
        // independent of email_on_result; own 7d claim, and a successful
        // auto-topup un-skips the next slot. May coincide once with the
        // opt-in skipped mail above (separate cooldowns).
        await maybeTriggerLowCredit(supaAdmin, SERVICE_ROLE_KEY, routine.user_id, balance);
        results.push({ id: routine.id, name: routine.name, status: "skipped_no_credits" });
        continue;
      }

      // Every closure restarts from scratch: whatever a half-finished earlier attempt
      // consumed is absorbed, not billed (the user is billed only for the attempt that
      // delivered). A free account runs the failsafe chain (failover.ts): Terra -> Luna
      // (plain, no web_search) -> Claude Haiku as the last resort; everyone else keeps
      // the Anthropic-first / OpenAI-fallback pair exactly as before.
      const resetUsage = () => { usage.inputTokens = 0; usage.outputTokens = 0; };
      const { value: completion, provider: servedBy, stepKey } = await runWithOpenAIFailover({
        supaAdmin,
        openaiApiKey: OPENAI_API_KEY,
        label: "run-routines",
        forceOpenAI: freeTier,
        anthropic: () => { resetUsage(); return runRoutineCompletion(anthropic, model, promptText, usage); },
        openai: () => {
          resetUsage();
          return runRoutineCompletionOpenAI(
            modelKey as ModelKey, promptText, usage,
            freeTier ? { firstResponseTimeoutMs: FREE_TIER_FIRST_RESPONSE_MS } : undefined,
          );
        },
        luna: freeTier ? () => { resetUsage(); return runRoutineCompletionLuna(promptText, usage); } : undefined,
      });
      const { resultText, inputTokens, outputTokens } = completion;

      // Bill credits -- summed across every Anthropic call this run made
      // (including any tool round), not just a single call's usage, so a
      // search-using routine is billed for the real extra tokens it
      // consumed.
      const cost = Math.max(
        1,
        Math.ceil(
          (inputTokens  / 1000) * rates.input +
          (outputTokens / 1000) * rates.output,
        ),
      );
      // Settle the pre-spend hold against actual cost (release/overage
      // row carries the token metadata; exact cost needs no second row).
      await settleReservationWith(supaAdmin, reservation!, {
        user_id: routine.user_id,
        reason:  "routine",
        team_id: routineProfile?.team_id ?? null,
        metadata: {
          routine_id: routine.id,
          provider: servedBy,
          model: stepKey === FREE_CHAIN_KEYS.luna ? FREE_TIER_LUNA_MODEL
            : servedBy === "openai" ? OPENAI_MODEL_MAP[modelKey as ModelKey] : model,
          input_tokens: inputTokens,
          output_tokens: outputTokens,
        },
      }, cost);
      reservationSettled = true;

      // Low-credit/auto-topup parity with web chat (2026-12-28): a
      // routine that drains into the warning window warns/rescues now,
      // not at the next skipped slot. Balance re-read is authoritative
      // under parallel spenders; trigger no-ops above the threshold.
      const { data: newBal, error: newBalErr } = await supaAdmin.rpc("get_credit_balance", { p_user_id: routine.user_id });
      if (newBalErr) console.error("run-routines: get_credit_balance failed, low-credit check skipped", routine.id, newBalErr.message);
      await maybeTriggerLowCredit(supaAdmin, SERVICE_ROLE_KEY, routine.user_id, newBal);

      // Advance routine schedule
      const { error: doneUpdErr } = await supaAdmin.from("user_routines").update({
        last_run_at: new Date().toISOString(),
        next_run_at: nextCronDate(routine.schedule).toISOString(),
        last_result: resultText.slice(0, 10000),
      }).eq("id", routine.id);
      if (doneUpdErr) console.error("run-routines: user_routines update failed (completed)", routine.id, doneUpdErr.message);

      const { error: logErr } = await supaAdmin.from("routine_run_log").insert({
        routine_id: routine.id,
        user_id:    routine.user_id,
        status:     "completed",
        detail:     resultText.slice(0, 500),
      });
      if (logErr) console.error("run-routines: routine_run_log insert failed", logErr.message);

      results.push({ id: routine.id, name: routine.name, status: "completed" });

      // Return-visit hook: email the owner a short summary of this result
      // if they've opted in. Awaited (not fire-and-forget) for the same
      // reason the chained-step invoke below is -- this isolate must not
      // get frozen/recycled mid-call. Never blocks the routine's own
      // success on an email failure.
      if (routine.email_on_result) {
        try {
          const { error: resultEmailErr } = await supaAdmin.functions.invoke("send-routine-result-email", {
            headers: { "X-Internal-Key": SERVICE_ROLE_KEY },
            body: { user_id: routine.user_id, routine_name: routine.name, result_text: resultText },
          });
          if (resultEmailErr) console.error("run-routines: send-routine-result-email invoke failed", resultEmailErr.message);
        } catch (emailErr) {
          console.error("run-routines: send-routine-result-email invoke failed", (emailErr as Error).message);
        }
      }

      // Chained next step: hand this routine's output to the next one as
      // context and run it immediately, rather than waiting for its own
      // schedule. Awaited (not fire-and-forget) so billing/results for the
      // whole chain land before this HTTP response returns, and so this
      // isolate doesn't get frozen/recycled mid-chain the way an
      // un-awaited background call risked (see CLAUDE.md's
      // EdgeRuntime.waitUntil() note). Depth-capped independently of the
      // DB's own cycle-detection trigger, which only guards against a true
      // cycle at write time, not a long legitimate chain.
      if (routine.next_routine_id && chainDepth < MAX_CHAIN_DEPTH - 1) {
        try {
          const { error: chainInvokeErr } = await supaAdmin.functions.invoke("run-routines", {
            headers: { Authorization: `Bearer ${SERVICE_ROLE_KEY}` },
            body: {
              routine_id: routine.next_routine_id,
              chain_context: resultText,
              chain_depth: chainDepth + 1,
            },
          });
          if (chainInvokeErr) console.error("run-routines: chained step invoke failed", routine.next_routine_id, chainInvokeErr.message);
        } catch (chainErr) {
          console.error("run-routines: chained step invoke failed", (chainErr as Error).message);
        }
      }
    } catch (e) {
      // Failed run is not billed: release the whole hold (absorbed tokens
      // are recorded in the log detail below, as before). Guarded by
      // reservationSettled so a post-settle error (email/chain) can't
      // refund a delivered, billed result.
      if (reservation && !reservationSettled) {
        try {
          await settleReservationWith(supaAdmin, reservation, {
            user_id: routine.user_id, reason: "routine",
            team_id: routineTeamId, metadata: { routine_id: routine.id, failed: true },
          }, 0);
        } catch (relErr) {
          console.error("run-routines: reserve release failed", (relErr as Error).message);
        }
      }
      const { error: errUpdErr } = await supaAdmin.from("user_routines").update({
        last_run_at: new Date().toISOString(),
        next_run_at: nextCronDate(routine.schedule).toISOString(),
        last_result: `Error: ${(e as Error).message}`,
      }).eq("id", routine.id);
      if (errUpdErr) console.error("run-routines: user_routines update failed (error path)", routine.id, errUpdErr.message);
      const { error: logErr } = await supaAdmin.from("routine_run_log").insert({
        routine_id: routine.id,
        user_id:    routine.user_id,
        status:     "error",
        // A failed run is not billed (nothing was delivered), but any tokens it
        // had already consumed are recorded so absorbed cost is visible.
        detail:     ((e as Error).message + (usage.inputTokens + usage.outputTokens > 0
          ? ` [absorbed, not billed: ${usage.inputTokens} in / ${usage.outputTokens} out tokens]` : "")).slice(0, 500),
      });
      if (logErr) console.error("run-routines: routine_run_log insert failed", logErr.message);
      results.push({ id: routine.id, name: routine.name, status: "error" });
    }
  }

  return new Response(JSON.stringify({ ran: results.length, deferred: scanDeferred, results }), {
    headers: { ...CORS, "Content-Type": "application/json" },
  });
});
