// embed-content v6 (2026-12-29 draft) — silent-error sweep: Voyage
// failures logged, vectors placed by index + dimension-checked,
// has_embeddings honest, cleanup/chunk_count writes checked, raw DB
// messages logged not returned, search degradation flagged.
// v5 (2026-12-29 draft) — per-type hourly rate limits
// (memory 240 / search 120 / document 20 per user) counted after
// validation, before any Voyage spend or DB write; RPC error fails
// closed. See _shared/embed-limit.ts.
// v4 (2026-12-28 draft) — server-side size caps before any
// Voyage spend or DB write (see _shared/embed-limit.ts); batched embeds;
// no orphan document row on chunk-insert failure. Caps are draft policy.
// v3 — CORS locked to aethyro.com (+ preview subdomains); was
// a bare "*". See chat/index.ts v48's comment for the rationale.
// v2 — voyage-4-lite (1024-dim), chunking + memory storage
// Stores memory turn embeddings and document-chunk embeddings in pgvector.
// Called fire-and-forget from chat (memory) and from the frontend (doc upload).
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2?target=deno";
import {
  validateEmbedBody, embedBatches, clampSearchLimit,
  EMBED_RATE_LIMITS, embedWindowStart, embedOverLimit,
} from "../_shared/embed-limit.ts";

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
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const VOYAGE_API_KEY    = Deno.env.get("VOYAGE_API_KEY");

const VOYAGE_MODEL = "voyage-4-lite"; // 1024-dim embeddings
const CHUNK_SIZE   = 800;             // characters per chunk
const CHUNK_OVERLAP = 100;

// ── Voyage AI embed ───────────────────────────────────────────────────────────

async function embedBatch(texts: string[]): Promise<(number[] | null)[]> {
  try {
    const resp = await fetch("https://api.voyageai.com/v1/embeddings", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${VOYAGE_API_KEY}`,
      },
      body: JSON.stringify({ model: VOYAGE_MODEL, input: texts }),
      signal: AbortSignal.timeout(15000),
    });
    if (!resp.ok) {
      console.error(`embed-content: Voyage embeddings HTTP ${resp.status} for batch of ${texts.length}`);
      return texts.map(() => null);
    }
    const data = await resp.json();
    // Place by the API's index field, not array position: a reordered
    // response must not attach vectors to the wrong chunks. Drop
    // wrong-dimension vectors rather than failing the pgvector insert.
    const vecs: (number[] | null)[] = texts.map(() => null);
    (data.data ?? []).forEach((d: any, pos: number) => {
      const i = Number.isInteger(d?.index) ? d.index : pos;
      if (i < 0 || i >= texts.length) return;
      if (Array.isArray(d.embedding) && d.embedding.length === 1024) vecs[i] = d.embedding;
      else console.error(`embed-content: Voyage vector ${i} bad dimension ${d.embedding?.length ?? "none"}, dropped`);
    });
    return vecs;
  } catch (e) {
    console.error("embed-content: Voyage embeddings request failed:", (e as Error)?.message ?? e);
    return texts.map(() => null);
  }
}

// Batched so one huge document is neither a single giant provider
// request nor all-or-nothing: a failed batch nulls only its chunks.
async function embed(texts: string[]): Promise<(number[] | null)[] | null> {
  if (!VOYAGE_API_KEY || !texts.length) return null;
  const out: (number[] | null)[] = [];
  for (const batch of embedBatches(texts)) out.push(...await embedBatch(batch));
  return out;
}

// ── Text chunker ──────────────────────────────────────────────────────────────

function chunkText(text: string): string[] {
  const chunks: string[] = [];
  let start = 0;
  while (start < text.length) {
    const end = Math.min(start + CHUNK_SIZE, text.length);
    chunks.push(text.slice(start, end).trim());
    start += CHUNK_SIZE - CHUNK_OVERLAP;
  }
  return chunks.filter(c => c.length > 20);
}

// ── Main handler ──────────────────────────────────────────────────────────────

serve(async (req) => {
  const CORS = corsHeadersFor(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST")
    return new Response("Method Not Allowed", { status: 405, headers: CORS });

  // Auth — accept both user JWT and service-role key
  const authHeader = req.headers.get("Authorization") || "";
  const jwt = authHeader.replace(/^Bearer\s+/, "");
  if (!jwt)
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401, headers: { ...CORS, "Content-Type": "application/json" },
    });

  let userId: string;
  const supaAdmin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

  // Try service-role path first (called internally with user_id in body)
  if (jwt === SERVICE_ROLE_KEY) {
    let body: any;
    try { body = await req.json(); } catch {
      return new Response(JSON.stringify({ error: "Invalid JSON" }), {
        status: 400, headers: { ...CORS, "Content-Type": "application/json" },
      });
    }
    userId = body.user_id;
    if (!userId)
      return new Response(JSON.stringify({ error: "user_id required" }), {
        status: 400, headers: { ...CORS, "Content-Type": "application/json" },
      });
    return handleRequest(body, userId, supaAdmin, CORS);
  }

  // User JWT path
  const supaUser = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${jwt}` } },
  });
  const { data: { user }, error } = await supaUser.auth.getUser();
  if (error || !user)
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401, headers: { ...CORS, "Content-Type": "application/json" },
    });

  let body: any;
  try { body = await req.json(); } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON" }), {
      status: 400, headers: { ...CORS, "Content-Type": "application/json" },
    });
  }

  return handleRequest(body, user.id, supaAdmin, CORS);
});

async function handleRequest(
  body: any,
  userId: string,
  supaAdmin: ReturnType<typeof createClient>,
  CORS: Record<string, string>,
): Promise<Response> {
  const ok = (data: any) =>
    new Response(JSON.stringify(data), {
      headers: { ...CORS, "Content-Type": "application/json" },
    });
  const err = (msg: string, status = 400) =>
    new Response(JSON.stringify({ error: msg }), {
      status, headers: { ...CORS, "Content-Type": "application/json" },
    });

  const verdict = validateEmbedBody(body);
  if (!verdict.ok) return err(verdict.error, verdict.status);
  const type: string = body.type; // 'memory' | 'document' | 'search'

  // Rate limit: counted after validation, before any Voyage call
  // or DB write, keyed by userId on both the JWT and service-role
  // paths. Fails CLOSED on RPC error (503) — see embed-limit.ts.
  const budget = EMBED_RATE_LIMITS[type as keyof typeof EMBED_RATE_LIMITS];
  const { data: rlCount, error: rlErr } = await supaAdmin.rpc("increment_rate_limit", {
    p_key_type: budget.keyType,
    p_key_value: userId,
    p_window_start: embedWindowStart(Date.now()),
  });
  if (rlErr) {
    console.error(`embed-content: ${type} rate limit check failed`, rlErr.message);
    return err("Temporarily unavailable", 503);
  }
  if (embedOverLimit(rlCount, budget.maxPerHour)) {
    return new Response(
      JSON.stringify({ error: `Too many ${type} requests, please try again later` }),
      { status: 429, headers: { ...CORS, "Content-Type": "application/json", "Retry-After": "3600" } },
    );
  }

  // ── Memory: embed a conversation turn ─────────────────────────────────────
  if (type === "memory") {
    const { role, content, conversation_id } = body;
    if (!role || !content) return err("role and content required");

    const vecs = await embed([content]);
    const embedding = vecs?.[0] ?? null;

    const { error } = await supaAdmin.from("memory_embeddings").insert({
      user_id: userId,
      conversation_id: conversation_id || null,
      role,
      content: content.slice(0, 4000),
      embedding,
    });
    if (error) { console.error("embed-content memory: insert failed", error.message); return err("internal error", 500); }
    return ok({ stored: true, has_embedding: !!embedding });
  }

  // ── Document: chunk + embed + store ──────────────────────────────────────
  if (type === "document") {
    const { name, content, file_type } = body;
    if (!name || !content) return err("name and content required");
    const chunks = chunkText(content);
    if (!chunks.length) return err("document has no embeddable content");

    // Create document record
    const { data: doc, error: docErr } = await supaAdmin
      .from("user_documents")
      .insert({
        user_id: userId,
        name,
        file_type: file_type || "text/plain",
        size_bytes: content.length,
      })
      .select("id")
      .single();
    if (docErr) { console.error("embed-content document: record insert failed", docErr.message); return err("internal error", 500); }

    const embeddings = await embed(chunks);

    const rows = chunks.map((chunk, i) => ({
      document_id: doc.id,
      user_id: userId,
      chunk_index: i,
      content: chunk,
      embedding: embeddings?.[i] ?? null,
    }));

    const { error: chunkErr } = await supaAdmin
      .from("document_chunks")
      .insert(rows);
    if (chunkErr) {
      // No orphan document row advertising chunks that never landed.
      const { error: delErr } = await supaAdmin.from("user_documents").delete().eq("id", doc.id);
      if (delErr) console.error("embed-content document: orphan cleanup delete failed", delErr.message);
      console.error("embed-content document: chunk insert failed", chunkErr.message);
      return err("internal error", 500);
    }

    // Update chunk count on document (checked: an unchecked failure
    // leaves the doc list showing 0 chunks for a stored document).
    const { error: countErr } = await supaAdmin
      .from("user_documents")
      .update({ chunk_count: chunks.length })
      .eq("id", doc.id);
    if (countErr) console.error("embed-content document: chunk_count update failed", countErr.message);

    // embeddings is a non-null array even when every batch failed;
    // report what actually landed, not the container.
    const embeddedChunks = embeddings?.filter(Boolean).length ?? 0;
    return ok({ document_id: doc.id, chunks: chunks.length, has_embeddings: embeddedChunks > 0, embedded_chunks: embeddedChunks });
  }

  // ── Semantic search: retrieve top-k similar chunks ────────────────────────
  if (type === "search") {
    const { query, source, limit: k } = body;
    if (!query) return err("query required");

    const vecs = await embed([query]);
    // No key, or the provider batch failed ([null]): empty results,
    // no RPC with a null embedding.
    if (!vecs?.[0]) return ok({ results: [], degraded: true });

    const rpc = source === "documents"
      ? "match_document_chunks"
      : "match_memory_embeddings";
    const { data, error } = await supaAdmin.rpc(rpc, {
      p_user_id: userId,
      p_embedding: vecs[0],
      p_limit: clampSearchLimit(k),
    });
    if (error) {
      // Search degrades to empty, but a real RPC breakage must not
      // be indistinguishable from "no matches" in the logs.
      console.error(`embed-content search ${rpc} failed:`, error.message);
      return ok({ results: [], degraded: true });
    }
    return ok({ results: data || [] });
  }

  return err("type must be 'memory', 'document', or 'search'"); // unreachable: validator gates
}
