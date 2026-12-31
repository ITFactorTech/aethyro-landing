// Append Promo2 scoring result to ledger record. Terry ran locally
// 2026-12-30 11:36 EST, reveal_verified, seed never seen by Mira.
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
const L = require('../app/arena-ledger.js');
const appDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'app');
const existing = JSON.parse(fs.readFileSync(path.join(appDir, 'arena-promo2-record.json'), 'utf8'));
const id = 'arena.promo2.heterogeneous_bundle3';
const ts = '2026-12-30T11:36:00-05:00';
const custody = { option: 'terry_held_seed',
  context: 'arena.promo2.heterogeneous_bundle3:scoring-v1',
  seed_commitment: 'ec4308cdc8dcea9eeaae8c25e6dae773acbe6f2a2fd194fb3722ce92a1e762cd',
  reveal_verified: true, seed_seen_by_mira: false, scoring_run: true,
  scoring_run_locally_by: 'terry', scoring_timestamp: ts };
const ledger = L.createLedger();
const steps = [
  { type: existing.events[0].type, capability_id: id,
    timestamp: existing.events[0].timestamp, payload: existing.events[0].payload },
  { type: 'BASELINE_EVALUATED', capability_id: id, timestamp: ts,
    payload: { determination: 'baseline_lacked', system: 'arena-cap41', form: 'T0',
      n: 400, fully_completed: 0, correct_pass: 0, completed: 0, wrong_pass: 0,
      abstained: 400,
      set_hash: 'e09e4d871f4e04d1452c82e9ec0b8a6bbd3e59c0c0346f770d9d55d1843b5a65',
      components: '5/6 clearly_failed, wrong_pass possessed',
      tier: 'promotion', custody } },
  { type: 'CANDIDATE_EVALUATED', capability_id: id, timestamp: ts,
    payload: { determination: 'candidate_acquired', system: 'arena-promo2', form: 'T0',
      n: 400, fully_completed: 400, correct_pass: 400, completed: 400,
      wrong_pass: 0, abstained: 0,
      set_hash: 'cc4ea6590ed0336c4b449e51fdc1f442862c79653fa357ecb1bdae1974c214f3',
      components: '6/6 possessed',
      transfer: { form: 'T1', n: 200, fully_completed: 200, correct_pass: 200,
        wrong_pass: 0, abstained: 0,
        set_hash: 'b94649c35f5ab8c997af8f1b9375b436fdf9e59802f1f96b8d928a4fbad1b83d',
        note: 'floors possessed; wrong_pass component inconclusive at n=200, descriptive preregistered' },
      retention_immediate: { form: 'T0', n: 200, fully_completed: 200,
        correct_pass: 200, wrong_pass: 0, abstained: 0,
        set_hash: '1d7a895afa978a5ebde41b3a5ccad5d59c5e42181a6d87b5a30e894f87dbdf70',
        note: 'floors possessed; wrong_pass component inconclusive at n=200, descriptive preregistered' },
      tier: 'promotion', custody } },
  { type: 'CAPABILITY_OUTCOME_ASSIGNED', capability_id: id, timestamp: ts,
    payload: { outcome: 'acquisition', tier: 'promotion',
      retention_status: 'pending',
      retention_checkpoints: '24h/7d/30d pending wall-clock, fresh Terry-held seed+commitment each',
      promotion: 'none_separate_terry_tap',
      ceiling: 'promotion-tier custody claim, bounded deterministic family arena.promo2.heterogeneous_bundle3; not general intelligence, no public claim, no live promotion' } },
];
for (const s of steps) { const r = ledger.append(s);
  if (!r.ok) { console.error('REJECTED', s.type, r.reason); process.exit(1); } }
if (ledger.events[0].entry_hash !== existing.events[0].entry_hash) {
  console.error('GENESIS MISMATCH'); process.exit(1); }
const bad = ledger.append({ type: 'PROMOTION_APPROVED', capability_id: id, timestamp: ts, payload: {} });
const budget = L.budgetCheck(
  { unique_tasks: 1800, task_executions: 1800, repeated_runs: 0, spend_usd: 0 },
  { unique_tasks: 1200, task_executions: 1200, repeated_runs: 0, spend_usd: 0 });
const out = { record: id, tier: 'promotion',
  status: 'scoring_complete_acquisition_recorded_retention_pending_promotion_none',
  events: ledger.events, audit: ledger.audit,
  negative_control_rejected: !bad.ok, state: ledger.state(id),
  chain: ledger.verifyChain(), budget, live_write: false };
fs.writeFileSync(path.join(appDir, 'arena-promo2-record.json'), JSON.stringify(out, null, 1) + '\n');
console.log(JSON.stringify({ state: out.state, chain: out.chain, budget,
  negative_control_rejected: out.negative_control_rejected,
  head: ledger.events[ledger.events.length - 1].entry_hash }, null, 1));
