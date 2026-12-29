// run-agent-task v6 — (1) a FAILED task is no longer charged (it used to cost the 10-credit
// minimum even when every step errored); (2) today's UTC date is in the step prompt.
// run-agent-task v5 — OpenAI failover on every model call (planner, each step's tool loop,
// final synthesis). Each call runs on Anthropic first and falls back to OpenAI if Anthropic
// throws or the shared provider_health circuit is open, so an unfunded Anthropic account no
// longer kills every agent task (it used to: planning silently fell to a default plan, then
// every step failed). Same prompts, same tools (web_search / crawl_site / synthesize), same
// billing (summed tokens at the task's own Claude tier rate, whichever provider answered).
// The credit_ledger row now carries metadata {providers, input_tokens, output_tokens}.
// run-agent-task v3 — Long-horizon agentic task runner
// Plans a goal into steps, executes each with tool use, stores progress in DB.
//
// v3 adds a crawl_site tool (Tavily's /crawl endpoint) -- a real multi-page
// crawl, as opposed to chat/index.ts's single-page fetch_url. This is
// exactly the "Tier 2" capability that function's own header comment
// deferred to agent_tasks: an edge function has a wall-clock execution
// ceiling a real crawl can exceed, so it needs to run as a background task
// (which this function already is, dispatched via a fire-and-forget POST
// from chat.html, not awaited inline in a chat turn) rather than a
// synchronous tool call inside a streaming chat reply. No new DB schema --
// a crawl is just another tool the planner/executor can reach for, same as
// web_search/synthesize, scoped by MAX_CRAWL_PAGES below.
//
// Verified live 2026-10-17 (TAVILY_API_KEY was restored the same day): a
// real agentic task with a crawl-this-site goal ran end-to-end, but
// crawl_site itself 401'd on every attempt -- "missing API key in
// Authorization header". Root-caused directly, not assumed: /crawl, unlike
// /search, rejects the api_key-in-body convention this file originally
// copied from webSearch() below. Confirmed live against both aethyro.com
// and a Wikipedia control URL -- both failed identically with api_key-in-
// body and both succeeded once switched to Bearer-header auth. Fixed in
// crawlSite() below.
//
// Separate, more concerning finding from the same test run, fixed
// 2026-10-17 in a follow-up pass: with crawl_site and web_search both
// failing, the final synthesize step still produced a long, confident,
// specific-looking "report" instead of surfacing the failure -- nothing
// about the output signaled it wasn't actually verified. webSearch() and
// crawlSite() now return {ok, text} with a "TOOL_FAILED:" marker in text
// on any failure/empty-result branch; executeStep()'s prompt tells the model not to answer
// from general knowledge when it sees that marker, and both executeStep()
// and the no-step-synthesized fallback below apply a deterministic
// warning banner whenever every tool call attempted actually failed --
// independent of whether the model honored the prompt instruction, so a
// confident-but-unverified report can no longer reach a user silently.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2?target=deno";
import Anthropic from "https://esm.sh/@anthropic-ai/sdk@0.24.3?target=deno";
import {
  OPENAI_MODEL_MAP, runWithOpenAIFailover, completeWithLuna, FREE_TIER_FIRST_RESPONSE_MS,
  type ModelKey,
} from "../_shared/failover.ts";
import { hasPurchased } from "../_shared/freetier.ts";
import { reserveCreditsWith, settleReservationWith } from "../_shared/billing.ts";
import { runOpenAIToolLoop } from "../_shared/openai_tools.ts";
import { validateGoal } from "../_shared/task-limit.ts";
import { maybeTriggerLowCredit } from "../_shared/low-credit-trigger.ts";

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
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE_ROLE_KEY  = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANTHROPIC_API_KEY = Deno.env.get("ANTHROPIC_API_KEY")!;
const TAVILY_API_KEY    = Deno.env.get("TAVILY_API_KEY");
const OPENAI_API_KEY    = Deno.env.get("OPENAI_API_KEY"); // optional -- unset just means no OpenAI failover

const PLANNER_MODEL = "claude-haiku-4-5-20251001";
const EXECUTOR_MODEL_MAP: Record<string, string> = {
  haiku:  "claude-haiku-4-5-20251001",
  sonnet: "claude-sonnet-5",
  opus:   "claude-opus-5-5",
};
// Credits charged per 1k tokens
const CREDIT_RATES: Record<string, { input: number; output: number }> = {
  haiku:  { input: 0.08,  output: 0.40 },
  sonnet: { input: 0.30,  output: 1.50 },
  opus:   { input: 1.50,  output: 7.50 },
};
const MAX_STEPS      = 6;
const STEP_MAX_TOOLS = 4;  // tool-use rounds per step
const STEP_MAX_TOK   = 2048;
const MIN_CREDITS    = 50; // gate: refuse if balance below this
const MAX_CRAWL_PAGES = 8; // hard cap regardless of what the model requests

// ── Tool definitions ──────────────────────────────────────────────────────────────────────

const ALL_TOOLS: Anthropic.Tool[] = [
  {
    name: "web_search",
    description: "Search the web for current information, facts, news, or research.",
    input_schema: {
      type: "object" as const,
      properties: { query: { type: "string", description: "Search query" } },
      required: ["query"],
    },
  },
  {
    name: "crawl_site",
    description:
      `Crawl multiple pages of a website (up to ${MAX_CRAWL_PAGES}), following internal links from the given starting URL, and return their content. ` +
      "Use this when the goal needs information spread across several pages of one site (e.g. a docs site, a multi-page article series) -- not for a single known page (use web_search's results directly for that) and not for discovering unrelated sites.",
    input_schema: {
      type: "object" as const,
      properties: {
        url: { type: "string", description: "The starting URL to crawl from, including https://" },
        max_pages: { type: "number", description: `How many pages to crawl, up to ${MAX_CRAWL_PAGES} (default ${MAX_CRAWL_PAGES})` },
      },
      required: ["url"],
    },
  },
  {
    name: "synthesize",
    description: "Produce the final answer or report from gathered information. Call this to conclude the task.",
    input_schema: {
      type: "object" as const,
      properties: {
        title:   { type: "string", description: "Short title for the result" },
        content: { type: "string", description: "Full result / answer / report in markdown" },
      },
      required: ["title", "content"],
    },
  },
];

function agentTools(): Anthropic.Tool[] {
  return TAVILY_API_KEY ? ALL_TOOLS : ALL_TOOLS.filter(t => t.name !== "web_search" && t.name !== "crawl_site");
}

// ── Multi-page crawl ──────────────────────────────────────────────────────────────────────
// Tavily's /crawl endpoint -- a real multi-page crawl (follows internal links
// from a starting URL), distinct from chat/index.ts's single-page fetch_url
// (Tavily's /extract). Runs here, not in chat's synchronous streaming loop,
// because this function already makes up to MAX_STEPS*STEP_MAX_TOOLS
// sequential Anthropic calls per task regardless of this tool, so the
// architecture already accepts a long-running total request; one more
// potentially-45s call per crawl invocation is proportionally small next to
// that, not a new risk class. Not independently verified against this
// project's actual edge-function wall-clock ceiling (plan-dependent,
// unchecked) -- worth watching for timeouts on a goal that triggers several
// crawls in one task.

// Returns {ok, text} rather than a bare string so the caller (executeStep)
// can tell a real result apart from an error/empty-result message -- see
// the TOOL_FAILED marker convention below, added to fix a real bug found
// live 2026-10-17: with every tool call failing, the model still produced
// a confident, specific-sounding report with no signal to the user that
// nothing was actually verified. ok=false always pairs with a `text` that
// starts with "TOOL_FAILED:" -- executeStep's prompt instructs the model
// to treat that marker as "do not answer from general knowledge as if
// this succeeded," and executeStep applies a deterministic banner on top
// regardless of whether the model honors that instruction.
async function crawlSite(url: string, requestedMaxPages: number | undefined): Promise<{ ok: boolean; text: string }> {
  if (!TAVILY_API_KEY) return { ok: false, text: "TOOL_FAILED: site crawl is unavailable (no API key configured)." };
  const limit = Math.max(1, Math.min(MAX_CRAWL_PAGES, requestedMaxPages || MAX_CRAWL_PAGES));
  try {
    const resp = await fetch("https://api.tavily.com/crawl", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        // /crawl (unlike /search) rejects api_key-in-body with a 401
        // ("missing API key in Authorization header") -- confirmed live
        // 2026-10-17 against both aethyro.com and a Wikipedia control URL,
        // both failing identically with api_key-in-body and both
        // succeeding with Bearer-header auth. Not an aethyro.com-specific
        // block, as the original 401s during live testing appeared to
        // suggest -- a plain wrong-auth-shape bug.
        "Authorization": `Bearer ${TAVILY_API_KEY}`,
      },
      body: JSON.stringify({
        url,
        max_depth: 2,
        limit,
        extract_depth: "basic",
        format: "markdown",
      }),
      signal: AbortSignal.timeout(45000), // a multi-page crawl is slower than a single fetch
    });
    if (!resp.ok) return { ok: false, text: `TOOL_FAILED: crawl request failed (HTTP ${resp.status}).` };
    const data = await resp.json();
    const pages = Array.isArray(data.results) ? data.results.slice(0, limit) : [];
    if (!pages.length) return { ok: false, text: "TOOL_FAILED: crawl returned no pages." };
    const out = pages
      .map((p: any) => `### ${p.url || "(unknown URL)"}\n${(p.raw_content || "").slice(0, 3000)}`)
      .join("\n\n");
    return { ok: true, text: `Crawled ${pages.length} page(s) from ${url}:\n\n${out}`.slice(0, 16000) };
  } catch {
    return { ok: false, text: "TOOL_FAILED: site crawl timed out or errored." };
  }
}

// ── Web search ──────────────────────────────────────────────────────────────────────────────

// Same {ok, text} convention as crawlSite() above -- see its comment.
async function webSearch(query: string): Promise<{ ok: boolean; text: string }> {
  if (!TAVILY_API_KEY) return { ok: false, text: "TOOL_FAILED: web search is unavailable (no API key configured)." };
  try {
    const r = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: TAVILY_API_KEY,
        query,
        max_results: 5,
        include_answer: true,
        search_depth: "advanced",
      }),
      signal: AbortSignal.timeout(12000),
    });
    if (!r.ok) return { ok: false, text: `TOOL_FAILED: search request failed (HTTP ${r.status}).` };
    const d = await r.json();
    let out = d.answer ? `Summary: ${d.answer}\n\n` : "";
    if (d.results?.length) {
      out += d.results.slice(0, 5).map((x: any, i: number) =>
        `${i + 1}. ${x.title}\n   ${(x.content || "").slice(0, 500)}`
      ).join("\n\n");
    }
    if (!out) return { ok: false, text: "TOOL_FAILED: search returned no results." };
    return { ok: true, text: out.slice(0, 8000) };
  } catch {
    return { ok: false, text: "TOOL_FAILED: search timed out or errored." };
  }
}

// ── Execute one step ─────────────────────────────────────────────────────────────────────────────

async function executeStep(
  anthropic: Anthropic,
  goal: string,
  stepDesc: string,
  stepContext: string,
  modelKey: string,
): Promise<{
  result: string;
  toolCalls: any[];
  done: boolean;
  inputTokens: number;
  outputTokens: number;
  toolAttempts: number;
  toolFailures: number;
}> {
  const model = EXECUTOR_MODEL_MAP[modelKey] ?? EXECUTOR_MODEL_MAP.haiku;
  const tools = agentTools();

  const messages: Anthropic.MessageParam[] = [{
    role: "user",
    content: stepPrompt(goal, stepDesc, stepContext),
  }];

  let toolCalls: any[] = [];
  let result = "";
  let done = false;
  let inputTokens = 0;
  let outputTokens = 0;
  let toolAttempts = 0;
  let toolFailures = 0;

  for (let round = 0; round < STEP_MAX_TOOLS; round++) {
    const r = await anthropic.messages.create({
      model,
      max_tokens: STEP_MAX_TOK,
      messages,
      tools,
      tool_choice: { type: "auto" },
    });

    inputTokens += r.usage.input_tokens;
    outputTokens += r.usage.output_tokens;

    const toolResults: Anthropic.ToolResultBlockParam[] = [];

    for (const blk of r.content) {
      if (blk.type !== "tool_use") continue;
      let toolResult = "";

      if (blk.name === "web_search") {
        const q = (blk.input as any).query || "";
        const res = await webSearch(q);
        toolResult = res.text;
        toolCalls.push({ tool: "web_search", query: q, ok: res.ok });
        toolAttempts++; if (!res.ok) toolFailures++;
      } else if (blk.name === "crawl_site") {
        const crawlUrl = (blk.input as any).url || "";
        const maxPages = (blk.input as any).max_pages;
        const res = await crawlSite(crawlUrl, maxPages);
        toolResult = res.text;
        toolCalls.push({ tool: "crawl_site", url: crawlUrl, ok: res.ok });
        toolAttempts++; if (!res.ok) toolFailures++;
      } else if (blk.name === "synthesize") {
        result = `**${(blk.input as any).title ?? "Result"}**\n\n${(blk.input as any).content ?? ""}`;
        done = true;
        toolResult = "Synthesis complete.";
        toolCalls.push({ tool: "synthesize" });
      }

      toolResults.push({ type: "tool_result", tool_use_id: blk.id, content: toolResult });
    }

    if (r.stop_reason !== "tool_use" || done) {
      if (!result) {
        result = r.content
          .filter(b => b.type === "text")
          .map(b => (b as any).text)
          .join("") || "Step completed.";
      }
      break;
    }

    messages.push(
      { role: "assistant", content: r.content },
      { role: "user",      content: toolResults },
    );
  }

  // Deterministic backstop, independent of whether the model honored the
  // instruction above: if every tool call this step actually attempted
  // failed, say so in the result regardless of what the model wrote. This
  // is the fix for the real bug found live 2026-10-17 -- a step whose only
  // tool calls all 401'd still produced a confident, specific-sounding
  // report with no signal to the user that nothing was verified.
  // toolAttempts > 0 guards a step that never called a tool at all (pure
  // reasoning, nothing to fail).
  if (toolAttempts > 0 && toolFailures === toolAttempts) {
    const failedTools = toolCalls.filter(t => t.tool !== "synthesize").map(t => t.tool).join(", ");
    result = `> ⚠️ **Research failed for this step** — every tool call (${failedTools}) returned an error or no data. The text below reflects the model's own general knowledge, not information verified by this step.\n\n${result}`;
  }

  return { result, toolCalls, done, inputTokens, outputTokens, toolAttempts, toolFailures };
}

// Shared by the Claude and OpenAI step executors so both get the identical instructions.
function stepPrompt(goal: string, stepDesc: string, stepContext: string): string {
  return `You are executing step "${stepDesc}" as part of the larger goal: "${goal}". Today's date is ${new Date().toISOString().slice(0, 10)} (UTC).\n\n` +
    `Context so far:\n${stepContext}\n\n` +
    `Complete this step. Use tools if needed. ` +
    `If a tool result is marked "TOOL_FAILED", that lookup did not succeed -- do not answer as if it had, and do not substitute your own general/background knowledge and present it as verified information from that tool. Say plainly in your result that the lookup failed and that part of your answer is unverified. ` +
    `When you have enough information to fully answer the entire goal, call the synthesize tool.`;
}

// OpenAI twin of executeStep, used when Anthropic is unavailable (see runWithOpenAIFailover).
// Same prompt, same three tools and executors, same per-step tool budget (then a forced-text
// answer rather than an empty result), same deterministic failure banner. Returns the same
// shape, so billing and step bookkeeping downstream don't care which provider answered.
async function executeStepOpenAI(
  goal: string,
  stepDesc: string,
  stepContext: string,
  modelKey: string,
  // Free-tier chain only: a first-response timeout, and "an empty step is a failed
  // attempt, not the 'Step completed.' fallback" so the chain moves on to Luna.
  chain?: { firstResponseTimeoutMs: number },
): Promise<{
  result: string; toolCalls: any[]; done: boolean;
  inputTokens: number; outputTokens: number; toolAttempts: number; toolFailures: number;
}> {
  const toolCalls: any[] = [];
  let result = "";
  let done = false;
  let toolAttempts = 0;
  let toolFailures = 0;

  const r = await runOpenAIToolLoop({
    ...(chain ? { firstResponseTimeoutMs: chain.firstResponseTimeoutMs } : {}),
    apiKey: OPENAI_API_KEY!,
    model: OPENAI_MODEL_MAP[(modelKey in OPENAI_MODEL_MAP ? modelKey : "haiku") as ModelKey],
    system: "You are Aethyro's research agent. Carry out the step you are given, using the tools when they help.",
    messages: [{ role: "user", content: stepPrompt(goal, stepDesc, stepContext) }],
    tools: agentTools() as any,
    executeTool: async (name, input) => {
      if (name === "web_search") {
        const q = String(input.query ?? "");
        const res = await webSearch(q);
        toolCalls.push({ tool: "web_search", query: q, ok: res.ok });
        toolAttempts++; if (!res.ok) toolFailures++;
        return res.text;
      }
      if (name === "crawl_site") {
        const url = String(input.url ?? "");
        const res = await crawlSite(url, typeof input.max_pages === "number" ? input.max_pages : undefined);
        toolCalls.push({ tool: "crawl_site", url, ok: res.ok });
        toolAttempts++; if (!res.ok) toolFailures++;
        return res.text;
      }
      if (name === "synthesize") {
        result = `**${(input.title as string) ?? "Result"}**\n\n${(input.content as string) ?? ""}`;
        done = true;
        toolCalls.push({ tool: "synthesize" });
        return "Synthesis complete.";
      }
      return "Tool execution failed or not supported.";
    },
    stopWhen: () => done,
    maxTokens: STEP_MAX_TOK * 2, // includes hidden reasoning tokens
    maxRounds: STEP_MAX_TOOLS,
    onTextDelta: () => {},
  });
  if (chain && !result && !r.fullText.trim()) throw new Error("OpenAI returned an empty step result");
  if (!result) result = r.fullText.trim() || "Step completed.";

  if (toolAttempts > 0 && toolFailures === toolAttempts) {
    const failedTools = toolCalls.filter(t => t.tool !== "synthesize").map(t => t.tool).join(", ");
    result = `> ⚠️ **Research failed for this step** — every tool call (${failedTools}) returned an error or no data. The text below reflects the model's own general knowledge, not information verified by this step.\n\n${result}`;
  }
  return { result, toolCalls, done, inputTokens: r.inputTokens, outputTokens: r.outputTokens, toolAttempts, toolFailures };
}

// Free-tier chain step 2 for a research step: gpt-6-luna as a plain completion. It
// has NO tools, so the step cannot search or crawl; the model is told so, and the
// result is prefixed with a visible warning that it is unverified (the same
// no-fabrication rule as the TOOL_FAILED banner above). Returns executeStepOpenAI's
// shape; done is false, so the remaining plan steps and the final synthesis still run.
async function executeStepLuna(
  goal: string,
  stepDesc: string,
  stepContext: string,
): Promise<{
  result: string; toolCalls: any[]; done: boolean;
  inputTokens: number; outputTokens: number; toolAttempts: number; toolFailures: number;
}> {
  const r = await completeWithLuna({
    apiKey: OPENAI_API_KEY!,
    system: "You are Aethyro's research agent. Carry out the step you are given.",
    user: stepPrompt(goal, stepDesc, stepContext) +
      "\n\nNOTE: no tools are available for this step (no web search, no page fetching). Do not call any tool and do not claim to have searched or read anything. Answer from your own knowledge, and say plainly which parts you could not verify.",
    maxTokens: STEP_MAX_TOK,
  });
  const result = `> ⚠️ **This step ran on a backup model without web tools** — treat its content as unverified.\n\n${r.text}`;
  return { result, toolCalls: [], done: false, inputTokens: r.inputTokens, outputTokens: r.outputTokens, toolAttempts: 0, toolFailures: 0 };
}

// ── Credits helper ──────────────────────────────────────────────────────────────────────────────

function calcCredits(
  totalInput: number,
  totalOutput: number,
  modelKey: string,
): number {
  const rates = CREDIT_RATES[modelKey] ?? CREDIT_RATES.haiku;
  const raw = (totalInput / 1000) * rates.input + (totalOutput / 1000) * rates.output;
  return Math.max(10, Math.ceil(raw));
}

// ── Main handler ──────────────────────────────────────────────────────────────────────────────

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

  let body: any;
  try { body = await req.json(); } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON" }), {
      status: 400, headers: { ...CORS, "Content-Type": "application/json" },
    });
  }

  // Goal bound (2026-12-28 draft): cap BEFORE credit gate/reserve/provider
  // — goal is re-sent on up to 26 calls and the reserve is partial, so an
  // uncapped goal's real input cost could exceed settled credits.
  const goalVerdict = validateGoal(body.goal);
  if (!goalVerdict.ok)
    return new Response(JSON.stringify({ error: goalVerdict.error }), {
      status: goalVerdict.status, headers: { ...CORS, "Content-Type": "application/json" },
    });
  const goal = body.goal.trim();

  let modelKey = ["haiku", "sonnet", "opus"].includes(body.model) ? body.model : "sonnet";
  const supaAdmin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

  // ── Credit gate ───────────────────────────────────────────────────────────────
  const { data: taskProfile, error: profileErr } = await supaAdmin
    .from("profiles").select("team_id, monthly_spend_cap_credits").eq("id", user.id).single();
  const { data: balance, error: balanceErr } = await supaAdmin.rpc("get_credit_balance", { p_user_id: user.id });
  // Fail closed (2026-11-06): get_credit_balance() coalesces to 0 (never null),
  // so a non-number or any read error means the preflight itself failed.
  if (profileErr || !taskProfile || balanceErr || typeof balance !== "number") {
    console.error("run-agent-task: billing preflight failed", profileErr?.message ?? balanceErr?.message ?? "invalid state");
    return new Response(JSON.stringify({ error: "Billing temporarily unavailable. Please try again in a moment." }), {
      status: 503, headers: { ...CORS, "Content-Type": "application/json" },
    });
  }
  // Free tier (2026-11-08): no purchase by this user or their team => Haiku
  // billing rate, served by OpenAI only (never the Anthropic account). Fails closed.
  const purchaseCheck = await hasPurchased(supaAdmin, user.id, taskProfile.team_id);
  if (!purchaseCheck.ok) {
    console.error("run-agent-task: purchase lookup failed", purchaseCheck.error);
    return new Response(JSON.stringify({ error: "Billing temporarily unavailable. Please try again in a moment." }), {
      status: 503, headers: { ...CORS, "Content-Type": "application/json" },
    });
  }
  const freeTier = !purchaseCheck.purchased;
  if (freeTier) modelKey = "haiku";
  const currentBalance = balance;
  if (currentBalance < MIN_CREDITS)
    return new Response(JSON.stringify({
      error: `Insufficient credits — need at least ${MIN_CREDITS}, have ${currentBalance}`,
    }), { status: 402, headers: { ...CORS, "Content-Type": "application/json" } });

  // Monthly spend cap (opt-in, NULL = off; same get_monthly_spend RPC chat uses).
  if (typeof taskProfile?.monthly_spend_cap_credits === "number") {
    const { data: spentSoFar, error: spendErr } = await supaAdmin.rpc("get_monthly_spend", { p_user_id: user.id });
    if (spendErr || typeof spentSoFar !== "number") {
      console.error("run-agent-task: monthly spend lookup failed", spendErr?.message ?? "non-numeric result");
      return new Response(JSON.stringify({ error: "Billing temporarily unavailable. Please try again in a moment." }), {
        status: 503, headers: { ...CORS, "Content-Type": "application/json" },
      });
    }
    const spent = spentSoFar;
    if (spent >= taskProfile.monthly_spend_cap_credits) {
      return new Response(JSON.stringify({
        error: "Monthly cap reached", monthly_spend: spent, monthly_cap: taskProfile.monthly_spend_cap_credits,
      }), { status: 402, headers: { ...CORS, "Content-Type": "application/json" } });
    }
  }

  // Reserve/settle (2026-12-28 draft): hold credits BEFORE provider spend
  // so parallel tasks (or task + chat/routine) can't jointly overdraw —
  // each used to pass the MIN_CREDITS gate, then charge post-hoc. Partial
  // hold = min(ceiling, balance): solo behavior unchanged (settle overage
  // can still overdraw one task, as today); a parallel task finds the pool
  // drained. Ceiling: planner + MAX_STEPS x STEP_MAX_TOOLS step rounds +
  // synthesis; output caps incl. OpenAI reasoning; input est. goal re-sent
  // per call + 8000-char tool-result cap per call, at executor rates.
  // Fail closed: RPC error = 503 no spend; insufficient (drained since the
  // balance read) = 402, same shape as the MIN_CREDITS gate, no task record.
  const rates = CREDIT_RATES[modelKey] ?? CREDIT_RATES.haiku;
  const providerCalls = 1 + MAX_STEPS * STEP_MAX_TOOLS + 1;
  const ceilingOutput = 1500 + MAX_STEPS * STEP_MAX_TOOLS * STEP_MAX_TOK + 4000;
  const ceiling = Math.max(MIN_CREDITS, Math.ceil(
    ((goal.length / 3 * providerCalls + providerCalls * 8000 / 3) / 1000) * rates.input +
    (ceilingOutput / 1000) * rates.output));
  const reservation = await reserveCreditsWith(supaAdmin, {
    user_id: user.id, team_id: taskProfile.team_id ?? null,
    amount: ceiling, reason: "agent_task",
    metadata: { model: modelKey, ceiling },
  }, { allowPartial: true });
  if (!reservation.ok && reservation.insufficient) {
    return new Response(JSON.stringify({
      error: `Insufficient credits — need at least ${MIN_CREDITS}, have ${reservation.balance ?? 0}`,
    }), { status: 402, headers: { ...CORS, "Content-Type": "application/json" } });
  }
  if (!reservation.ok) {
    console.error("run-agent-task: credit reserve unavailable");
    return new Response(JSON.stringify({ error: "Billing temporarily unavailable. Please try again in a moment." }), {
      status: 503, headers: { ...CORS, "Content-Type": "application/json" },
    });
  }

  // ── Create task record ─────────────────────────────────────────────────────────
  const { data: task, error: taskErr } = await supaAdmin
    .from("agent_tasks")
    .insert({ user_id: user.id, goal, status: "running" })
    .select("id")
    .single();
  if (taskErr) {
    // No spend happened: full-release the hold before returning.
    await settleReservationWith(supaAdmin, reservation, {
      user_id: user.id, team_id: taskProfile.team_id ?? null,
      reason: "agent_task", metadata: { failed: true },
    }, 0);
    return new Response(JSON.stringify({ error: taskErr.message }), {
      status: 500, headers: { ...CORS, "Content-Type": "application/json" },
    });
  }

  const taskId: string = task.id;
  const anthropic = new Anthropic({ apiKey: ANTHROPIC_API_KEY });
  let totalInput = 0, totalOutput = 0;
  const servedBy = new Set<string>(); // providers that actually answered a call in this task
  const planPrompt =
    `Break down this goal into ${MAX_STEPS} or fewer concrete, actionable steps. ` +
    `Return ONLY a JSON array of step description strings, no explanation.\n\nGoal: ${goal}`;

  // ── Planning phase ───────────────────────────────────────────────────────────────────
  let plan: string[] = [];
  try {
    const { value: planCall, provider: planBy } = await runWithOpenAIFailover({
      supaAdmin,
      forceOpenAI: freeTier,
      openaiApiKey: OPENAI_API_KEY,
      label: "run-agent-task/plan",
      anthropic: async () => {
        const planRes = await anthropic.messages.create({
          model: PLANNER_MODEL,
          max_tokens: 400,
          messages: [{ role: "user", content: planPrompt }],
        });
        const raw = planRes.content.find(b => b.type === "text") as any;
        return { text: (raw?.text || "") as string, input: planRes.usage.input_tokens, output: planRes.usage.output_tokens };
      },
      openai: async () => {
        const r = await runOpenAIToolLoop({
          apiKey: OPENAI_API_KEY!,
          model: OPENAI_MODEL_MAP.haiku,
          system: "You are a planning assistant. Follow the format instructions exactly.",
          messages: [{ role: "user", content: planPrompt }],
          tools: [],
          executeTool: async () => "",
          maxTokens: 1500, // includes hidden reasoning tokens
          ...(freeTier ? { firstResponseTimeoutMs: FREE_TIER_FIRST_RESPONSE_MS } : {}),
          onTextDelta: () => {},
        });
        // Free-tier chain: an empty plan is a failed attempt (next: Luna), not a silent default plan.
        if (freeTier && !r.fullText.trim()) throw new Error("OpenAI returned an empty plan");
        return { text: r.fullText, input: r.inputTokens, output: r.outputTokens };
      },
      luna: freeTier ? async () => {
        const r = await completeWithLuna({
          apiKey: OPENAI_API_KEY!,
          system: "You are a planning assistant. Follow the format instructions exactly.",
          user: planPrompt,
          maxTokens: 400,
        });
        return { text: r.text, input: r.inputTokens, output: r.outputTokens };
      } : undefined,
    });
    servedBy.add(planBy);
    totalInput  += planCall.input;
    totalOutput += planCall.output;
    const match = planCall.text.match(/\[[\s\S]*?\]/);
    if (match) plan = (JSON.parse(match[0]) as string[]).slice(0, MAX_STEPS);
  } catch { /* fall through to default plan */ }

  if (!plan.length) plan = ["Research the topic", "Analyse findings", "Synthesise and report"];

  await supaAdmin.from("agent_tasks").update({ plan: { steps: plan } }).eq("id", taskId);
  await supaAdmin.from("agent_task_steps").insert(
    plan.map((desc, i) => ({ task_id: taskId, step_index: i, description: desc, status: "pending" }))
  );

  // ── Execution phase ───────────────────────────────────────────────────────────────
  let stepContext = `Goal: ${goal}\n\n`;
  let finalResult = "";
  let taskFailed = false;
  let totalToolAttempts = 0;
  let totalToolFailures = 0;

  for (let i = 0; i < plan.length; i++) {
    // Mark step running
    await supaAdmin.from("agent_task_steps")
      .update({ status: "running" })
      .eq("task_id", taskId)
      .eq("step_index", i);

    try {
      const { value: stepRes, provider: stepBy } = await runWithOpenAIFailover({
        supaAdmin,
        forceOpenAI: freeTier,
        openaiApiKey: OPENAI_API_KEY,
        label: "run-agent-task/step",
        anthropic: () => executeStep(anthropic, goal, plan[i], stepContext, modelKey),
        openai: () => executeStepOpenAI(
          goal, plan[i], stepContext, modelKey,
          freeTier ? { firstResponseTimeoutMs: FREE_TIER_FIRST_RESPONSE_MS } : undefined,
        ),
        luna: freeTier ? () => executeStepLuna(goal, plan[i], stepContext) : undefined,
      });
      servedBy.add(stepBy);
      const { result, toolCalls, done, inputTokens: si, outputTokens: so, toolAttempts, toolFailures } = stepRes;

      totalInput  += si;
      totalOutput += so;
      totalToolAttempts += toolAttempts;
      totalToolFailures += toolFailures;

      stepContext += `\nStep ${i + 1} (${plan[i]}):\n${result}\n`;

      await supaAdmin.from("agent_task_steps").update({
        status:     "completed",
        result:     result.slice(0, 4000),
        tool_calls: toolCalls,
      }).eq("task_id", taskId).eq("step_index", i);

      if (done) {
        finalResult = result;
        // Mark all remaining steps as skipped
        if (i + 1 < plan.length) {
          await supaAdmin.from("agent_task_steps")
            .update({ status: "skipped" })
            .eq("task_id", taskId)
            .gt("step_index", i);
        }
        break;
      }
    } catch (e) {
      await supaAdmin.from("agent_task_steps").update({
        status: "failed",
        result: `Error: ${(e as Error).message}`,
      }).eq("task_id", taskId).eq("step_index", i);
      taskFailed = true;
      break;
    }
  }

  // ── Final synthesis if no step called synthesize ────────────────────────────────
  if (!finalResult && !taskFailed) {
    // Same real bug this file's header comment and the 2026-10-17
    // CLAUDE.md entry describe, reached via the other code path: a task
    // whose every tool call failed still got a confident report here too,
    // since this prompt never saw the per-step failure markers or had any
    // instruction not to fabricate. Same fix: instruct + deterministic
    // backstop, independent of model compliance.
    const allToolsFailed = totalToolAttempts > 0 && totalToolFailures === totalToolAttempts;
    try {
      const synthPrompt =
        `You completed research for this goal: "${goal}"\n\nWork done:\n${stepContext}\n\n` +
        `Write a comprehensive final answer/report in markdown. If any part of the work above is marked "TOOL_FAILED" or otherwise shows a research step that failed, say so plainly instead of filling the gap with your own general knowledge presented as verified fact.`;
      const { value: synth, provider: synthBy } = await runWithOpenAIFailover({
        supaAdmin,
        forceOpenAI: freeTier,
        openaiApiKey: OPENAI_API_KEY,
        label: "run-agent-task/synthesis",
        anthropic: async () => {
          const synthRes = await anthropic.messages.create({
            model:      EXECUTOR_MODEL_MAP[modelKey] ?? EXECUTOR_MODEL_MAP.haiku,
            max_tokens: 2000,
            messages: [{ role: "user", content: synthPrompt }],
          });
          return {
            text: ((synthRes.content.find(b => b.type === "text") as any)?.text || "") as string,
            input: synthRes.usage.input_tokens,
            output: synthRes.usage.output_tokens,
          };
        },
        openai: async () => {
          const r = await runOpenAIToolLoop({
            apiKey: OPENAI_API_KEY!,
            model: OPENAI_MODEL_MAP[(modelKey in OPENAI_MODEL_MAP ? modelKey : "haiku") as ModelKey],
            system: "You are Aethyro's research agent. Write the final report the user asked for.",
            messages: [{ role: "user", content: synthPrompt }],
            tools: [],
            executeTool: async () => "",
            maxTokens: 4000, // includes hidden reasoning tokens
            ...(freeTier ? { firstResponseTimeoutMs: FREE_TIER_FIRST_RESPONSE_MS } : {}),
            onTextDelta: () => {},
          });
          // Free-tier chain: an empty report is a failed attempt (next: Luna), not "Task complete.".
          if (freeTier && !r.fullText.trim()) throw new Error("OpenAI returned an empty report");
          return { text: r.fullText, input: r.inputTokens, output: r.outputTokens };
        },
        luna: freeTier ? async () => {
          const r = await completeWithLuna({
            apiKey: OPENAI_API_KEY!,
            system: "You are Aethyro's research agent. Write the final report the user asked for.",
            user: synthPrompt,
            maxTokens: 2000,
          });
          return { text: r.text, input: r.inputTokens, output: r.outputTokens };
        } : undefined,
      });
      servedBy.add(synthBy);
      totalInput  += synth.input;
      totalOutput += synth.output;
      finalResult = synth.text || "Task complete.";
    } catch { finalResult = stepContext.trim() || "Task complete."; }
    if (allToolsFailed) {
      finalResult = `> ⚠️ **Research failed** — every tool call attempted for this task returned an error or no data. This report reflects the model's own general knowledge, not information verified during this task.\n\n${finalResult}`;
    }
  }

  // ── Billing ──────────────────────────────────────────────────────────────────────────────
  // A task that FAILED delivered nothing, so it is not charged (same rule as chat's
  // empty-reply fix and failed routines). Before 2026-11-08 the ledger insert ran
  // regardless of taskFailed, so a task that died on every provider still cost the
  // 10-credit minimum. What the failed attempt consumed is absorbed and logged.
  const cost = taskFailed ? 0 : calcCredits(totalInput, totalOutput, modelKey);
  // Settle the pre-spend hold against actual cost; cost=0 (failed task)
  // full-releases, so a failed task stays unbilled as before.
  await settleReservationWith(supaAdmin, reservation, {
    user_id: user.id,
    reason:  "agent_task",
    team_id: taskProfile?.team_id ?? null,
    metadata: { providers: [...servedBy], input_tokens: totalInput, output_tokens: totalOutput, task_id: taskId },
  }, cost);
  if (cost === 0) {
    console.error(`agent_task ${taskId} failed -- not billed (absorbed ${totalInput} in / ${totalOutput} out tokens)`);
  }

  // ── Finalise task record ──────────────────────────────────────────────────────────
  const { error: finaliseErr } = await supaAdmin.from("agent_tasks").update({
    status:       taskFailed ? "failed" : "completed",
    result:       finalResult.slice(0, 20000),
    credits_used: cost,
    updated_at:   new Date().toISOString(),
  }).eq("id", taskId);
  if (finaliseErr) console.error(`run-agent-task: finalise update failed for task ${taskId} (billed ${cost})`, finaliseErr.message);

  const { data: newBal, error: newBalErr } = await supaAdmin.rpc("get_credit_balance", { p_user_id: user.id });
  if (newBalErr) console.error("run-agent-task: post-billing balance lookup failed (low-credit check skipped)", newBalErr.message);
  // Low-credit/auto-topup parity with web chat (2026-12-28); only a
  // billed task counts as the drain that crossed the threshold.
  if (cost > 0) await maybeTriggerLowCredit(supaAdmin, SERVICE_ROLE_KEY, user.id, newBal);

  return new Response(JSON.stringify({
    task_id:      taskId,
    status:       taskFailed ? "failed" : "completed",
    result:       finalResult,
    credits_used: cost,
    balance:      typeof newBal === "number" ? newBal : null,
  }), { headers: { ...CORS, "Content-Type": "application/json" } });
});
