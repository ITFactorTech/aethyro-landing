// Stream-meta honesty (2026-12-30): both chat servers always append a
// USAGE_MARK meta object, so a missing/unparseable one is a truncated
// stream — the client must disclose stale balance/cost instead of
// swallowing the parse error and presenting old numbers as current.
// Run: node supabase/functions/_tests/node/stream-meta-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const src = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("meta parse failure is tracked, not swallowed", () => {
  assert.match(src, /var meta=null, metaOk=false;/);
  assert.match(src, /catch\(e\)\{ meta=null; metaOk=false; \}/);
  assert.doesNotMatch(src, /if\(meta\.error\)\{[^}]*\}\s*\}catch\(e\)\{\}/);
});
t("meta must be a non-null object to count as ok", () => {
  assert.match(src, /if\(!meta\|\|typeof meta!=='object'\) throw/);
  assert.match(src, /metaOk=true;/);
});
t("reply without meta discloses possibly-stale balance", () => {
  assert.match(src, /if\(!metaOk && bubble\.parentNode\)/);
  assert.match(src, /cost\/balance update didn’t arrive — the balance shown may be stale/);
  assert.match(src, /free-remaining update didn’t arrive/);
});
t("empty reply without meta warns charge is unconfirmed before resend", () => {
  assert.match(src, /whether it was charged is unconfirmed — check your balance\/history before sending again/);
});
t("empty reply with meta keeps the plain retry text", () => {
  assert.match(src, /bubble\.textContent=metaOk\s*\n?\s*\? "Aethyro didn't generate a reply/);
});
console.log(`${n}/${n} PASS`);
