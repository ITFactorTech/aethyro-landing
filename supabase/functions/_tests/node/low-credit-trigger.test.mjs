// Low-credit/auto-topup trigger parity (2026-12-28): api-chat,
// run-agent-task, run-routines warn/rescue like web chat instead of
// draining silently to 402/skip.
// Run: node --experimental-strip-types --no-warnings supabase/functions/_tests/node/low-credit-trigger.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  lowCreditGateOpen,
  lowCreditTriggerFor,
  maybeTriggerLowCredit,
} from "../../_shared/low-credit-trigger.ts";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };

await t("trigger windows: >30 none, 1-30 low, <=0 depleted, junk none", () => {
  assert.equal(lowCreditTriggerFor(31), null);
  assert.deepEqual(lowCreditTriggerFor(30), { depleted: false });
  assert.deepEqual(lowCreditTriggerFor(1), { depleted: false });
  assert.deepEqual(lowCreditTriggerFor(0), { depleted: true });
  assert.deepEqual(lowCreditTriggerFor(-34), { depleted: true });
  for (const junk of [null, undefined, NaN, Infinity, "12", {}])
    assert.equal(lowCreditTriggerFor(junk), null);
});
await t("1-day invoke gate: null/garbage open, recent closed, old open", () => {
  const now = Date.parse("2026-12-28T22:06:00.000Z");
  assert.equal(lowCreditGateOpen(null, now), true);
  assert.equal(lowCreditGateOpen("not-a-date", now), true);
  assert.equal(lowCreditGateOpen("2026-12-28T10:00:00.000Z", now), false);
  assert.equal(lowCreditGateOpen("2026-12-27T22:06:00.000Z", now), false); // exactly 1d: chat parity (<)
  assert.equal(lowCreditGateOpen("2026-12-27T22:05:59.000Z", now), true);
});

function fakeSupa(prof) {
  const calls = { selects: 0, invokes: [] };
  return {
    calls,
    from: () => ({
      select: () => ({
        eq: () => ({
          single: async () => { calls.selects++; return { data: prof }; },
        }),
      }),
    }),
    functions: {
      invoke: async (name, opts) => { calls.invokes.push([name, opts]); return { data: {}, error: null }; },
    },
  };
}
await t("above threshold: zero reads, zero invokes (hot path untouched)", async () => {
  const s = fakeSupa({ auto_topup_enabled: true });
  await maybeTriggerLowCredit(s, "k", "u1", 500);
  assert.equal(s.calls.selects, 0);
  assert.deepEqual(s.calls.invokes, []);
});
await t("low + auto-topup on: email then auto-topup, internal key, exact body", async () => {
  const s = fakeSupa({ low_credit_warned_at: null, credits_depleted_warned_at: null, auto_topup_enabled: true });
  await maybeTriggerLowCredit(s, "k", "u1", 12);
  assert.deepEqual(s.calls.invokes.map(([name]) => name),
    ["send-low-credit-email", "auto-topup-charge"]);
  assert.deepEqual(s.calls.invokes[0][1], {
    headers: { "X-Internal-Key": "k" },
    body: { user_id: "u1", balance: 12, depleted: false },
  });
  assert.deepEqual(s.calls.invokes[1][1].body, { user_id: "u1" });
});
await t("depleted: own gate column; recent low warn does not block; auto-topup still rescues", async () => {
  const recent = new Date(Date.now() - 3600_000).toISOString();
  const s = fakeSupa({ low_credit_warned_at: recent, credits_depleted_warned_at: null, auto_topup_enabled: true });
  await maybeTriggerLowCredit(s, "k", "u1", 0);
  assert.deepEqual(s.calls.invokes.map(([name]) => name),
    ["send-low-credit-email", "auto-topup-charge"]);
  assert.equal(s.calls.invokes[0][1].body.depleted, true);
});
await t("gate closed: no email invoke, auto-topup unaffected; auto-topup off: email only", async () => {
  const recent = new Date(Date.now() - 3600_000).toISOString();
  const s1 = fakeSupa({ low_credit_warned_at: recent, auto_topup_enabled: true });
  await maybeTriggerLowCredit(s1, "k", "u1", 12);
  assert.deepEqual(s1.calls.invokes.map(([name]) => name), ["auto-topup-charge"]);
  const s2 = fakeSupa({ low_credit_warned_at: null, auto_topup_enabled: false });
  await maybeTriggerLowCredit(s2, "k", "u1", 12);
  assert.deepEqual(s2.calls.invokes.map(([name]) => name), ["send-low-credit-email"]);
});
await t("profile/invoke failure swallowed, never throws into billed response", async () => {
  const boom = {
    from: () => { throw new Error("db down"); },
    functions: { invoke: async () => { throw new Error("no"); } },
  };
  await maybeTriggerLowCredit(boom, "k", "u1", 5); // must resolve
});
await t("wiring: all four spenders trigger via shared helper (chat deduped 2026-12-29)", () => {
  const api = read("supabase/functions/api-chat/index.ts");
  assert.equal((api.match(/maybeTriggerLowCredit\(supaAdmin, SERVICE_ROLE_KEY, keyRow\.user_id, newBalance\)/g) || []).length, 1); // in bill(): stream+non-stream
  const task = read("supabase/functions/run-agent-task/index.ts");
  assert.match(task, /if \(cost > 0\) await maybeTriggerLowCredit\(supaAdmin, SERVICE_ROLE_KEY, user\.id, newBal\)/);
  const routines = read("supabase/functions/run-routines/index.ts");
  assert.equal((routines.match(/maybeTriggerLowCredit\(supaAdmin, SERVICE_ROLE_KEY, routine\.user_id,/g) || []).length, 2); // completed + skipped
  const chat = read("supabase/functions/chat/index.ts");
  assert.equal((chat.match(/await maybeTriggerLowCredit\(supaAdmin, SERVICE_ROLE_KEY, user\.id, newBal\)/g) || []).length, 1);
  assert.equal((chat.match(/functions\.invoke\("send-low-credit-email"/g) || []).length, 0);
  assert.doesNotMatch(read("supabase/functions/_shared/low-credit-trigger.ts"),
    /update\(\{ (low_credit_warned_at|credits_depleted_warned_at):/); // never burns claim
});
console.log(`PASS ${n}/${n}`);
