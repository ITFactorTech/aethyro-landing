// Opus-warn count honesty (2026-12-31 q30 0206): the new-account
// message total is known only via statCount (error-free finite
// non-negative integer); malformed/error/nullish replies are unknown
// and keep the no-warn path instead of masquerading as a known
// above/below-threshold count.
// Run: node supabase/functions/_tests/node/opus-warn-count-honesty.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../../../../", import.meta.url);
const chat = readFileSync(new URL("app/chat.html", root), "utf8");
let n = 0; const t = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

t("statCount gate present; old raw comparison gone", () => {
  assert.ok(chat.includes("var msgCount=statCount(r);"));
  assert.ok(chat.includes("if(msgCount===null) return false;"));
  assert.ok(chat.includes("return msgCount < NEW_ACCOUNT_MSG_THRESHOLD;"));
  assert.ok(!chat.includes("return r.count < NEW_ACCOUNT_MSG_THRESHOLD;"));
  assert.ok(!chat.includes("if(r.error || r.count==null) return false;"));
});

t("validator behavior re-executed via extracted statCount", () => {
  const m = chat.match(/function statCount\(res\)\{[\s\S]*?\n  \}/);
  assert.ok(m, "statCount present");
  const statCount = eval(`(${m[0]})`);
  const warn = (r) => { const c = statCount(r); return c === null ? false : c < 6; };
  assert.equal(warn({ count: 0 }), true);
  assert.equal(warn({ count: 5 }), true);
  assert.equal(warn({ count: 6 }), false);
  assert.equal(warn({ count: 100 }), false);
  for (const bad of [NaN, Infinity, -Infinity, -1, 1.5, "3", null, undefined])
    assert.equal(warn({ count: bad }), false, `unknown, no warn: ${String(bad)}`);
  assert.equal(warn({ count: 0, error: { message: "x" } }), false, "error reply unknown");
  assert.equal(warn(null), false, "nullish reply unknown, no throw");
  assert.equal(warn(undefined), false);
});

console.log(`opus-warn-count-honesty: ${n}/${n} PASS`);
