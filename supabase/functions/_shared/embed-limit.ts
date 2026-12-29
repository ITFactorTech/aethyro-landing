// embed-limit (2026-12-28 draft): pre-spend bounds for embed-content,
// the last paid-provider surface with no server-side size cap. The
// frontend's 10 MB document check is client-only; a direct API caller
// could POST unbounded content, which chunked at a 700-char step into
// an unbounded single Voyage request plus unbounded DB rows, free.
// Caps below are draft policy for review, enforced BEFORE any
// provider call or DB write. In-cap traffic is unchanged: chat sends
// memory slices of 2000 chars, search queries are user messages.
export const EMBED_CAPS = {
  memoryContent: 4000,   // matches existing storage slice
  searchQuery: 2000,
  documentContent: 350_000, // ~500 chunks at 700-char step
  documentName: 255,
  fileType: 100,
  embedBatch: 128,       // texts per Voyage request
} as const;

export type EmbedVerdict =
  | { ok: true }
  | { ok: false; status: 400 | 413; error: string };

const bad = (error: string): EmbedVerdict => ({ ok: false, status: 400, error });
const big = (error: string): EmbedVerdict => ({ ok: false, status: 413, error });

function checkString(v: unknown, field: string, cap: number): EmbedVerdict {
  if (typeof v !== "string" || !v.trim()) return bad(`${field} required`);
  if (v.length > cap) return big(`${field} exceeds ${cap} characters`);
  return { ok: true };
}

export function validateEmbedBody(body: any): EmbedVerdict {
  if (!body || typeof body !== "object") return bad("invalid body");
  switch (body.type) {
    case "memory": {
      if (body.role !== "user" && body.role !== "assistant")
        return bad("role must be 'user' or 'assistant'");
      return checkString(body.content, "content", EMBED_CAPS.memoryContent);
    }
    case "document": {
      const name = checkString(body.name, "name", EMBED_CAPS.documentName);
      if (!name.ok) return name;
      if (body.file_type !== undefined) {
        const ft = checkString(body.file_type, "file_type", EMBED_CAPS.fileType);
        if (!ft.ok) return ft;
      }
      return checkString(body.content, "content", EMBED_CAPS.documentContent);
    }
    case "search": {
      if (body.source !== undefined && body.source !== "memory" &&
          body.source !== "documents")
        return bad("source must be 'memory' or 'documents'");
      return checkString(body.query, "query", EMBED_CAPS.searchQuery);
    }
    default:
      return bad("type must be 'memory', 'document', or 'search'");
  }
}

// Search top-k bound. Math.min(k, 10) alone is not a bound: a
// non-numeric k gives NaN, which JSON-serializes to null, and
// Postgres `LIMIT NULL` means no limit at all — every own row in
// one response. Negative/fractional k errored in the RPC and was
// swallowed as "no matches". Finite numbers floor+clamp to 1..10;
// anything else falls back to the default 5.
export function clampSearchLimit(k: unknown): number {
  if (typeof k !== "number" || !Number.isFinite(k)) return 5;
  return Math.min(10, Math.max(1, Math.floor(k)));
}

// Per-type hourly rate budgets (2026-12-29 draft). Size caps bound
// one call; call count was unbounded, and this surface charges no
// credits: memory = 1 Voyage embed + 1 DB row, search = 1 embed +
// pgvector RPC, document = up to 350k chars/~500 chunks per call.
// Legit rates: memory 2/chat turn (internal fire-and-forget),
// search 2/manual global-search click, document 1/manual upload —
// caps are generous multiples. Separate key types so document spam
// cannot lock out memory/search. Counted via the existing
// increment_rate_limit RPC (20261003155311) after body validation,
// before any Voyage call or DB write; caller fails CLOSED on RPC
// error (not a purchase path; memory errors are ignored by chat,
// search degrades to empty results, document upload can retry).
export const EMBED_RATE_LIMITS = {
  memory:   { maxPerHour: 240, keyType: "embed_memory" },
  search:   { maxPerHour: 120, keyType: "embed_search" },
  document: { maxPerHour: 20,  keyType: "embed_document" },
} as const;

export function embedWindowStart(nowMs: number): string {
  return new Date(Math.floor(nowMs / 3600000) * 3600000).toISOString();
}

// count is the post-increment value from increment_rate_limit.
// Non-number/NaN is not "over" here — the caller fails closed on
// RPC error before consulting this.
export function embedOverLimit(count: unknown, max: number): boolean {
  return typeof count === "number" && Number.isFinite(count) && count > max;
}

// Split texts into provider-sized batches, preserving order.
export function embedBatches<T>(items: T[], size = EMBED_CAPS.embedBatch): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}
