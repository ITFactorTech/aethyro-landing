// team-invite — pure input validation for team-manage (2026-12-28 draft).
// Invite is consent-based: invite creates a pending row, only the invitee
// can accept. These validators keep non-string/oversized fields from
// crashing .trim() or reaching the DB.
export const TEAM_NAME_MAX = 60;
export const INVITE_EMAIL_MAX = 254;
export const INVITE_TTL_MS = 7 * 24 * 3600 * 1000;
// team-manage list caps (2026-12-29 draft): fetch cap+1, slice, and
// report truncation instead of letting PostgREST max-rows silently
// truncate member/invite lists the dashboard states as exact counts.
export const TEAM_LIST_MEMBERS_MAX = 200;
export const TEAM_LIST_INVITES_MAX = 50;
export function boundedList<T>(rows: T[] | null | undefined, max: number): { rows: T[]; truncated: boolean } {
  const all = rows || [];
  return { rows: all.slice(0, max), truncated: all.length > max };
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function isUuid(v: unknown): v is string {
  return typeof v === "string" && UUID_RE.test(v);
}
// Returns trimmed name (default when blank), or null for non-string input.
export function parseTeamName(v: unknown): string | null {
  if (v === undefined || v === null) return "My Team";
  if (typeof v !== "string") return null;
  return v.trim().slice(0, TEAM_NAME_MAX) || "My Team";
}
// Returns normalized email, or null when missing/non-string/oversized/no @.
export function parseInviteEmail(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const email = v.trim().toLowerCase();
  if (!email || email.length > INVITE_EMAIL_MAX || !email.includes("@")) return null;
  return email;
}
export function inviteExpiresAt(nowMs: number): string {
  return new Date(nowMs + INVITE_TTL_MS).toISOString();
}
