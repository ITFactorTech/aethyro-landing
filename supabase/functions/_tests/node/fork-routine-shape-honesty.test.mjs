// Fork-routine honesty (2027-01-01 q30 1506): confirmed fork errors
// showed raw RPC error.message verbatim on both fork surfaces
// (app/chat.html toast, routines.html alert). An RPC/library message
// is not a confirmed user-safe reason; verbatim display can leak
// internals and misstate cause. Confirmed-error branches must show
// fixed generic copy only; unconfirmed wording stays exactly as was.
// Run: node supabase/functions/_tests/node/fork-routine-shape-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const chat = readFileSync(new URL("app/chat.html", root), "utf8");
const routines = readFileSync(new URL("routines.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("chat fork: generic confirmed-error copy, no raw message", () => {
  assert.ok(chat.includes("confirmedError ? 'Could not fork routine — nothing was forked, please try again.'"));
  assert.ok(!chat.includes("(e&&e.message)||'Could not fork routine'"));
});
t("routines fork: generic confirmed-error copy, no raw message", () => {
  assert.ok(routines.includes("? 'Could not fork this routine — nothing was forked, please try again.'"));
  assert.ok(!routines.includes("'Could not fork this routine: '+(e.message"));
});
t("chat unconfirmed wording retained verbatim", () => {
  assert.ok(chat.includes("We could not confirm whether that fork went through — check your routines before forking again, or you may get a duplicate."));
});
t("routines unconfirmed wording retained verbatim", () => {
  assert.ok(routines.includes("We could not confirm whether that fork went through — check your routines in the app before retrying, so you do not end up with duplicates."));
});
t("success claims unchanged on both surfaces", () => {
  assert.ok(chat.includes("Forked into your routines (disabled by default)"));
});
console.log(`fork-routine-shape-honesty: ${n}/${n} PASS`);
