// Voice-input honesty (2027-01-01 q30 1536): chat voice errors showed
// the raw SpeechRecognition code verbatim ("Voice error: not-allowed"),
// naming neither cause nor fix, and the result listener read
// r[0].transcript unguarded (malformed shape throws silently; empty
// transcript appends a stray space). Known codes map to fixed plain
// copy, unknown codes are generic, 'aborted' stays silent, and only
// string transcripts reach the composer.
// Run: node supabase/functions/_tests/node/voice-input-shape-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const chat = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("raw error code never shown", () => {
  assert.ok(!chat.includes("'Voice error: '+e.error"));
  assert.ok(!chat.includes("showToast(msg,'err');\n      if(e.error"));
});
t("known codes map to plain cause+fix copy", () => {
  assert.ok(chat.includes("Microphone access is blocked — allow it in your browser site settings, then try again"));
  assert.ok(chat.includes("No microphone was found — connect one, then try again"));
  assert.ok(chat.includes("Didn't hear anything — try speaking again"));
  assert.ok(chat.includes("Voice service unreachable — check your connection, then try again"));
  assert.ok(chat.includes("Voice input is not supported for this language in your browser"));
  assert.ok(chat.includes("'Voice input failed — please try again'"));
});
t("aborted stays silent", () => {
  assert.ok(chat.includes("if(code==='aborted') return;"));
});
t("transcript string-guarded, empty leaves composer untouched", () => {
  assert.ok(chat.includes("typeof r[0].transcript==='string'"));
  assert.ok(!chat.includes("map(function(r){ return r[0].transcript; })"));
  assert.ok(chat.includes("if(!transcript){ showToast(\"Didn't catch that — try speaking again\",'err'); return; }"));
});
console.log(`voice-input-shape-honesty: ${n}/${n} PASS`);
