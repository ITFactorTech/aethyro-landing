// chat-limit (2026-12-28 draft): pre-spend bounds for chat, the last
// paid-provider surface with no server-side input cap. api-chat already
// caps 20 messages x 8000 chars; chat capped nothing -- message and the
// last-20 history entries were any length/type, image attachments any
// base64 size (the frontend 5 MB check is client-only). The credit
// reserve is partial (min(ceiling, balance)), so a low-balance/free
// user could send a multi-million-char prompt whose real provider
// input cost far exceeds the credits settled, and embedText(message)
// spent Voyage money before the reserve. Caps below are draft policy
// for review, enforced BEFORE credit check / Voyage / provider.
// In-cap traffic is unchanged: frontend sends <=3 attachments <=5 MB,
// assistant replies are <=8192 tokens (~32k chars) in history.
export const CHAT_CAPS = {
  message: 100_000,
  historyEntries: 500,     // raw array; only last 20 user/assistant used
  historyContent: 50_000,  // per surviving entry
  attachments: 3,          // matches existing MAX_ATTACHMENTS slice
  imageData: 7_000_000,    // base64 chars ~= 5 MB binary (frontend cap)
  textContent: 5_500_000,  // frontend 5 MB file; prompt slice stays 30k
  filename: 255,
} as const;

const IMAGE_MEDIA_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp"];

export type ChatVerdict =
  | { ok: true }
  | { ok: false; status: 400 | 413; error: string };

const bad = (error: string): ChatVerdict => ({ ok: false, status: 400, error });
const big = (error: string): ChatVerdict => ({ ok: false, status: 413, error });

export function validateChatBody(body: any): ChatVerdict {
  if (!body || typeof body !== "object") return bad("invalid body");

  // Message may be empty only when attachments carry the turn (existing
  // behaviour); if present it must be a string within cap.
  if (body.message !== undefined && body.message !== null) {
    if (typeof body.message !== "string") return bad("message must be a string");
    if (body.message.length > CHAT_CAPS.message)
      return big(`message exceeds ${CHAT_CAPS.message} characters`);
  }

  if (body.history !== undefined && body.history !== null) {
    if (!Array.isArray(body.history)) return bad("history must be an array");
    if (body.history.length > CHAT_CAPS.historyEntries)
      return big(`history exceeds ${CHAT_CAPS.historyEntries} entries`);
    // Mirror the handler: non user/assistant entries are dropped, then
    // only the last 20 reach the provider -- validate exactly those.
    const surviving = body.history
      .filter((m: any) => m && (m.role === "user" || m.role === "assistant"))
      .slice(-20);
    for (const m of surviving) {
      if (typeof m.content !== "string")
        return bad("history content must be a string");
      if (m.content.length > CHAT_CAPS.historyContent)
        return big(`history entry exceeds ${CHAT_CAPS.historyContent} characters`);
    }
  }

  if (body.attachments !== undefined && body.attachments !== null) {
    if (!Array.isArray(body.attachments)) return bad("attachments must be an array");
    // Handler slices to MAX_ATTACHMENTS; validate only what it would use.
    for (const att of body.attachments.slice(0, CHAT_CAPS.attachments)) {
      if (!att || typeof att !== "object") return bad("attachment must be an object");
      if (att.filename !== undefined && att.filename !== null) {
        if (typeof att.filename !== "string") return bad("filename must be a string");
        if (att.filename.length > CHAT_CAPS.filename)
          return big(`filename exceeds ${CHAT_CAPS.filename} characters`);
      }
      if (att.type === "image") {
        if (!IMAGE_MEDIA_TYPES.includes(att.mediaType))
          return bad("image mediaType must be png, jpeg, gif, or webp");
        if (typeof att.data !== "string" || !att.data)
          return bad("image data required");
        if (att.data.length > CHAT_CAPS.imageData)
          return big(`image exceeds ${CHAT_CAPS.imageData} base64 characters`);
      } else if (att.type === "text") {
        if (typeof att.content !== "string") return bad("text attachment content required");
        if (att.content.length > CHAT_CAPS.textContent)
          return big(`text attachment exceeds ${CHAT_CAPS.textContent} characters`);
      } else {
        return bad("attachment type must be 'image' or 'text'");
      }
    }
  }

  return { ok: true };
}
