// Reserve/settle (2026-12-28): atomic ceiling hold before provider call.
// Run: node supabase/functions/_tests/node/reserve-settle.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { reserveCredits, settleReservation } from "../../_shared/billing.ts";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };

const mig = read("supabase/migrations/20261228000003_reserve_credits_rpc.sql");
await t("G1 migration: advisory lock, service_role only, insufficient path", () => {
  assert.match(mig, /pg_advisory_xact_lock\(hashtext\('credit_pool:'/);
  assert.match(mig, /grant execute on function public\.reserve_credits[\s\S]*?to service_role/);
  assert.match(mig, /revoke all on function public\.reserve_credits[\s\S]*?from public, anon, authenticated/);
  assert.match(mig, /'insufficient', true/);
  assert.match(mig, /release_stale_reservations/);
  assert.match(mig, /reason in \('chat_usage','api_usage','routine','agent_task'\)/);
});
const row = { user_id: "u", team_id: null, amount: 31, reason: "api_usage" };
await t("G2 reserve ok / insufficient / rpc error", async () => {
  const ok = await reserveCredits(async () => ({ data: { ok: true, balance: 69 }, error: null }), row, { newId: () => "r1" });
  assert.deepEqual([ok.ok, ok.balance, ok.charge_id], [true, 69, "r1"]);
  const ins = await reserveCredits(async () => ({ data: { ok: false, insufficient: true, balance: 10 }, error: null }), row);
  assert.deepEqual([ins.ok, ins.insufficient, ins.balance], [false, true, 10]);
  const err = await reserveCredits(async () => ({ data: null, error: { code: "08006" } }), row);
  assert.equal(err.ok, false);
});
await t("G2 settle release / overage / exact / full-release ids+delta", async () => {
  const rows = [];
  const insert = async (r) => { rows.push(r); return { error: null }; };
  const res = { ok: true, charge_id: "r1", amount: 31 };
  const srow = { user_id: "u", reason: "api_usage" };
  await settleReservation(insert, res, srow, 12);
  assert.deepEqual([rows[0].delta, rows[0].metadata.charge_id, rows[0].metadata.kind],
                   [19, "r1:release", "release"]);
  await settleReservation(insert, res, srow, 40);
  assert.deepEqual([rows[1].delta, rows[1].metadata.charge_id, rows[1].metadata.kind],
                   [-9, "r1:overage", "overage"]);
  assert.equal(await settleReservation(insert, res, srow, 31), null);
  assert.equal(rows.length, 2);
  await settleReservation(insert, res, srow, 0);
  assert.equal(rows[2].delta, 31);
});
await t("G3 api-chat reserves before provider, settles, releases on error", () => {
  const src = read("supabase/functions/api-chat/index.ts");
  assert.ok(src.indexOf("reserveCreditsWith") < src.indexOf("anthropic.messages.stream"));
  assert.ok(src.indexOf("reserveCreditsWith") < src.indexOf("anthropic.messages.create"));
  assert.match(src, /settleReservationWith\(supaAdmin, reservation/);
  assert.equal((src.match(/await releaseFull\(\)/g) || []).length, 2);
  assert.doesNotMatch(src, /chargeCreditsWith/);
  assert.match(src, /required_ceiling: ceiling/);
});
console.log(`reserve-settle ${n}/${n} PASS`);
