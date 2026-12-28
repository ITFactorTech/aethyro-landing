// connector-path (2026-12-28 draft): bounds for GitHub/Notion connector
// arguments before they are spliced into API paths. Callers: chat's tool
// executor (arguments are LLM-controlled, so steerable by injected
// retrieved content) and connector-proxy (user-controlled). Previously
// list_issues/read_file/notion_read_page validated nothing and the repo
// regex used by the newer tools still admitted ".." as a segment, so
// /repos/../../<endpoint> normalized inside fetch to an arbitrary GET
// endpoint under the user's own token (e.g. /user/emails) beyond the
// intended read operations. Validators return the encoded path segment
// or null; null means reject before any provider call. Legitimate
// owner/repo, nested file paths (spaces etc. percent-encoded per
// segment), and Notion UUIDs pass unchanged in meaning.

const OWNER_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38}[A-Za-z0-9])?$/;
const REPO_RE = /^[A-Za-z0-9._-]{1,100}$/;
const NOTION_ID_RE =
  /^(?:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}|[0-9a-fA-F]{32})$/;

export const CONNECTOR_CAPS = { query: 1000, path: 1024, token: 4096 } as const;

/** "owner/repo" -> encoded "owner/repo", or null. Dot-segments rejected. */
export function encodeGithubRepo(repo: unknown): string | null {
  if (typeof repo !== "string") return null;
  const parts = repo.split("/");
  if (parts.length !== 2) return null;
  const [owner, name] = parts;
  if (!OWNER_RE.test(owner)) return null;
  if (!REPO_RE.test(name) || name === "." || name === "..") return null;
  return `${encodeURIComponent(owner)}/${encodeURIComponent(name)}`;
}

/** Repo-relative file path -> per-segment encoded path, or null. */
export function encodeGithubPath(path: unknown): string | null {
  if (typeof path !== "string" || !path || path.length > CONNECTOR_CAPS.path) return null;
  if (path.startsWith("/") || path.includes("\\")) return null; // ?/# are safe: percent-encoded per segment below
  const segments = path.split("/");
  if (segments.some((s) => !s || s === "." || s === "..")) return null;
  return segments.map(encodeURIComponent).join("/");
}

/** Notion page/block id (UUID or bare 32-hex) or null. */
export function encodeNotionId(id: unknown): string | null {
  if (typeof id !== "string" || !NOTION_ID_RE.test(id)) return null;
  return id;
}

export type QueryVerdict =
  | { ok: true; query: string }
  | { ok: false; status: 400 | 413; error: string };

export function validateConnectorQuery(query: unknown, allowEmpty = false): QueryVerdict {
  if (query === undefined || query === null) query = "";
  if (typeof query !== "string") return { ok: false, status: 400, error: "query must be a string" };
  if (!allowEmpty && !query.trim()) return { ok: false, status: 400, error: "query required" };
  if (query.length > CONNECTOR_CAPS.query)
    return { ok: false, status: 413, error: `query exceeds ${CONNECTOR_CAPS.query} characters` };
  return { ok: true, query };
}

export function validateConnectorToken(token: unknown): string | null {
  if (typeof token !== "string") return null;
  const t = token.trim();
  if (!t || t.length > CONNECTOR_CAPS.token) return null;
  return t;
}
