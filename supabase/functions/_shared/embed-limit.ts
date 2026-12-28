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
    case "search":
      return checkString(body.query, "query", EMBED_CAPS.searchQuery);
    default:
      return bad("type must be 'memory', 'document', or 'search'");
  }
}

// Split texts into provider-sized batches, preserving order.
export function embedBatches<T>(items: T[], size = EMBED_CAPS.embedBatch): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}
