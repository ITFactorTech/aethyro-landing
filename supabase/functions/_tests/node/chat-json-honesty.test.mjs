// Chat .json() honesty (2026-12-29): unchecked parse at task/connect/
// run-routine/integrations/checkout sites replaced with confirmed-vs-
// unknown wording; routine status mapped; checkout https-only.
// Run: node supabase/functions/_tests/node/chat-json-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const chat = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("no unchecked await .json() at mutation/checkout sites", () => {
  assert.ok(!chat.includes("await r.json();"));
  assert.ok(!chat.includes("await resp.json();"));
  assert.equal((chat.match(/\.json\(\)\.catch\(function\(\)\{ return null; \}\)/g) || []).length, 10) // +1 github-oauth begin checked parse 2026-12-31;
});
t("task: success only on numeric credits_used, unknown otherwise", () => {
  assert.match(chat, /typeof d\.credits_used!=='number'/);
  assert.equal((chat.match(/Task result unconfirmed — check Tasks before retrying/g) || []).length, 2);
  assert.match(chat, /typeof d\.error==='string'\)\?d\.error:'Task failed — check Tasks/);
});
t("connect: unknown clears token, never claims connected on null", () => {
  for (const frag of [
    "GitHub connection unconfirmed — check status below before retrying",
    "Notion connection unconfirmed — check status below before retrying",
    "catch(e){ $('ghTokenInput').value='';",
    "catch(e){ $('ntTokenInput').value='';",
  ]) assert.ok(chat.includes(frag), frag);
  assert.ok(!chat.includes("'GitHub connected as '+(d.metadata"));
});
t("routine run: status mapped, skipped/error never 'complete'", () => {
  for (const frag of [
    "st==='completed') showToast('Routine complete','ok')",
    "Routine skipped — not enough credits",
    "Routine skipped — monthly spend cap reached",
    "Routine already running — check History",
    "Routine run failed — see History",
    "Routine run unconfirmed — check History before running again",
  ]) assert.ok(chat.includes(frag), frag);
});
t("integrations require array; checkout https-only + nothing-charged", () => {
  assert.match(chat, /!Array\.isArray\(d\.integrations\)/);
  assert.match(chat, /d\.url\.indexOf\('https:\/\/'\)!==0/);
  assert.equal((chat.match(/Could not confirm checkout started — nothing was charged, try again/g) || []).length, 2);
  assert.ok(!chat.includes("Network error starting checkout"));
});
console.log(`chat-json-honesty: ${n}/${n} PASS`);
