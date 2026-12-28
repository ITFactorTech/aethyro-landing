// Chat partial reserve/settle (2026-12-28): hold min(ceiling,balance)
// pre-spend; solo behavior unchanged, parallel second turn 402s.
// Run: node supabase/functions/_tests/node/chat-reserve.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { reserveCredits, settleReservation } from "../../_shared/billing.ts";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };

await t("G1 migration 000004: partial branch, default false, service_role only", () => {
  const mig = read("supabase/migrations/20261228000004_reserve_credits_partial.sql");
  assert.match(mig, /p_allow_partial boolean default false/);
  assert.match(mig, /v_reserve := least\(p_amount, v_balance\)/);
  assert.match(mig, /not \(p_allow_partial and v_balance > 0\)/);
  assert.match(mig, /'reserved', v_reserve/);
  assert.match(mig, /drop function if exists public\.reserve_credits\(uuid, uuid, integer, text, text, jsonb\)/);
  assert.match(mig, /grant execute on function public\.reserve_credits\(uuid, uuid, integer, text, text, jsonb, boolean\)\s+to service_role/);
  assert.match(mig, /revoke all on function public\.reserve_credits\(uuid, uuid, integer, text, text, jsonb, boolean\)\s+from public, anon, authenticated/);
});

await t("G2 allowPartial forwards flag; reserved overrides amount", async () => {
  let args;
  const rpc = async (fn, a) => { args = a; return { data: { ok: true, balance: 0, reserved: 47 }, error: null }; };
  const r = await reserveCredits(rpc,
    { user_id: "u", amount: 184, reason: "chat_usage" },
    { newId: () => "c1", allowPartial: true });
  assert.equal(args.p_allow_partial, true);
  assert.deepEqual([r.ok, r.amount, r.balance], [true, 47, 0]);
  const r2 = await reserveCredits(
    async () => ({ data: { ok: true, balance: 69 }, error: null }),
    { user_id: "u", amount: 31, reason: "api_usage" });
  assert.equal(r2.amount, 31); // no reserved field: requested amount stands
});

await t("G2 settle vs partial hold: release / overage / full-release", async () => {
  const rows = [];
  const insert = async (r) => { rows.push(r); return { error: null }; };
  const res = { ok: true, charge_id: "c1", amount: 47 };
  const row = { user_id: "u", reason: "chat_usage" };
  await settleReservation(insert, res, row, 12);
  assert.deepEqual([rows[0].delta, rows[0].metadata.charge_id], [35, "c1:release"]);
  await settleReservation(insert, res, row, 81); // solo overdraw, as today
  assert.deepEqual([rows[1].delta, rows[1].metadata.charge_id], [-34, "c1:overage"]);
  await settleReservation(insert, res, row, 0); // empty reply / failure
  assert.equal(rows[2].delta, 47);
});

await t("G3 chat wiring: reserve pre-stream, settle in finalize, release on failure", () => {
  const src = read("supabase/functions/chat/index.ts");
  assert.ok(src.indexOf("reserveCreditsWith") < src.indexOf("new ReadableStream"));
  assert.ok(src.indexOf("reserveCreditsWith") < src.indexOf("anthropic.messages.create({\n              model: MODEL"));
  assert.match(src, /\{ allowPartial: true \}\)/);
  assert.match(src, /reservation\.insufficient[\s\S]{0,200}status: 402/);
  assert.match(src, /if \(!reservation\.ok\)[\s\S]{0,200}status: 503/);
  assert.equal((src.match(/settleReservationWith\(supaAdmin, reservation/g) || []).length, 2);
  assert.match(src, /metadata: \{ model: modelKey, failed: true \},\n          \}, 0\)/);
  assert.doesNotMatch(src, /chargeCreditsWith/);
});

console.log(`chat-reserve ${n}/${n} PASS`);
