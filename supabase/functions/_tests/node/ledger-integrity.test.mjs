// Ledger integrity (2026-12-28): reason-enum regression + charge retry.
// Run: node supabase/functions/_tests/node/ledger-integrity.test.mjs
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { chargeCredits } from "../../_shared/billing.ts";
const root = new URL("../../../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok ${n} - ${name}`); };

const mig = read("supabase/migrations/20261228000001_credit_ledger_refund_reason.sql");
const enumSet = new Set([...mig.matchAll(/'([a-z_]+)'/g)].map((m) => m[1]));

await t("draft enum = prior full set + refund, nothing dropped", () => {
  for (const r of ["purchase","chat_usage","signup_bonus","admin_adjustment",
                   "referral_bonus","routine","agent_task","api_usage","refund"])
    assert.ok(enumSet.has(r), `missing ${r}`);
});
await t("every delta+reason ledger literal in functions is in enum", () => {
  const dirs = readdirSync(new URL("supabase/functions/", root), { withFileTypes: true })
    .filter((e) => e.isDirectory() && e.name !== "_tests");
  const found = new Set();
  for (const d of dirs) {
    let src; try { src = read(`supabase/functions/${d.name}/index.ts`); } catch { continue; }
    for (const m of src.matchAll(/delta:[^}]{0,200}?reason:\s*"([a-z_]+)"/gs)) found.add(m[1]);
  }
  assert.ok(found.size >= 6, `found ${[...found]}`);
  for (const r of found) assert.ok(enumSet.has(r), `${r} not in enum`);
  console.log("   reasons in code:", [...found].sort().join(","));
});
await t("charge_id unique-index migration present", () => {
  const m2 = read("supabase/migrations/20261228000002_credit_ledger_charge_id_idx.sql");
  assert.match(m2, /credit_ledger_charge_id_idx/);
  assert.match(m2, /metadata ->> 'charge_id'/);
});
const noSleep = async () => {};
await t("transient fail x2 then ok: attempts=3, same charge_id", async () => {
  const ids = []; let c = 0;
  const r = await chargeCredits(async (row) => { ids.push(row.metadata.charge_id);
    return { error: ++c < 3 ? { code: "08006", message: "conn" } : null }; },
    { user_id: "u", delta: -5, reason: "chat_usage" }, { sleep: noSleep, newId: () => "cid-1" });
  assert.deepEqual([r.ok, r.attempts], [true, 3]);
  assert.ok(ids.every((i) => i === "cid-1"));
});
await t("ok first try: attempts=1; 23505 = already charged", async () => {
  const a = await chargeCredits(async () => ({ error: null }),
    { user_id: "u", delta: -5, reason: "routine" }, { sleep: noSleep });
  assert.deepEqual([a.ok, a.attempts], [true, 1]);
  const b = await chargeCredits(async () => ({ error: { code: "23505", message: "dup" } }),
    { user_id: "u", delta: -5, reason: "routine" }, { sleep: noSleep });
  assert.deepEqual([b.ok, b.alreadyCharged], [true, true]);
});
await t("always fail: ok=false attempts=3 (loud, not silent)", async () => {
  const r = await chargeCredits(async () => ({ error: { code: "23514", message: "check" } }),
    { user_id: "u", delta: -5, reason: "api_usage" }, { sleep: noSleep });
  assert.deepEqual([r.ok, r.attempts], [false, 3]);
});
await t("spenders bill via billing.ts helpers, no direct usage insert", () => {
  // api-chat moved to reserve/settle 2026-12-28 (reserve-settle.test.mjs);
  // the other 3 still charge post-hoc via chargeCreditsWith.
  for (const f of ["chat","run-agent-task","run-routines"]) {
    const src = read(`supabase/functions/${f}/index.ts`);
    assert.match(src, /chargeCreditsWith\(supaAdmin/, f);
    assert.doesNotMatch(src, /from\("credit_ledger"\)\.insert/, f);
  }
  const api = read("supabase/functions/api-chat/index.ts");
  assert.match(api, /reserveCreditsWith\(supaAdmin/);
  assert.doesNotMatch(api, /from\("credit_ledger"\)\.insert/);
});
console.log(`${n} tests passed`);
