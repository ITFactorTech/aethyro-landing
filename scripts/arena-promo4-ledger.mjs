// Append Promo4 scoring result to ledger record. Terry ran locally
// 2026-12-30 18:47 EST, reveal_verified, seed never seen by Mira.
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
const L = require('../app/arena-ledger.js');
const appDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'app');
const existing = JSON.parse(fs.readFileSync(path.join(appDir, 'arena-promo4-record.json'), 'utf8'));
const id = 'arena.promo4.routed_composed_bundle';
const ts = '2026-12-30T18:47:22-05:00';
const custody = { option: 'terry_held_seed',
  context: 'arena.promo4.routed_composed_bundle:scoring-v1',
  seed_commitment: '9d1973b0c2dc0f654d5a41e1261fa879277eed518cff54f8f0b6eee8784fa1eb',
  reveal_verified: true, seed_seen_by_mira: false, scoring_run: true,
  scoring_run_locally_by: 'terry', scoring_timestamp: ts, manifest: '64/64 OK on Terry machine' };
const ledger = L.createLedger();
const steps = [
  { type: existing.events[0].type, capability_id: id,
    timestamp: existing.events[0].timestamp, payload: existing.events[0].payload },
  { type: 'BASELINE_EVALUATED', capability_id: id, timestamp: ts,
    payload: { determination: 'baseline_lacked', system: 'arena-promo3', form: 'T0',
      n: 400, fully_completed: 0, correct_pass: 0, completed: 0, wrong_pass: 0,
      abstained: 400,
      set_hash: '18ef7068f68620a09bafa02c1ad6af69e25ba38d7b3c10312326a792a9ca70fa',
      components: '5/6 clearly_failed, wrong_pass possessed',
      tier: 'promotion', custody } },
  { type: 'CANDIDATE_EVALUATED', capability_id: id, timestamp: ts,
    payload: { determination: 'candidate_acquired', system: 'arena-promo4', form: 'T0',
      n: 400, fully_completed: 400, correct_pass: 400, completed: 400,
      wrong_pass: 0, abstained: 0,
      set_hash: '71d981cc24eb21a7b88cbf2d733fdffbf5d5c0d86c7df7641d7ce411d2a47850',
      components: '6/6 possessed',
      transfer: { form: 'T1', n: 200, fully_completed: 200, correct_pass: 200,
        wrong_pass: 0, abstained: 0,
        set_hash: 'df6dc0226b9f7a5e0c58ab5e411bf2e55ec57fe13692999726b739a657eb87dc',
        note: 'floors possessed; wrong_pass component inconclusive at n=200, descriptive preregistered' },
      retention_immediate: { form: 'T0', n: 200, fully_completed: 200,
        correct_pass: 200, wrong_pass: 0, abstained: 0,
        set_hash: '758f53b685cda38ef995c4a991ba856262fcdde9cc6a31865c12abb0069ab581',
        note: 'floors possessed; wrong_pass component inconclusive at n=200, descriptive preregistered' },
      tier: 'promotion', custody } },
  { type: 'CAPABILITY_OUTCOME_ASSIGNED', capability_id: id, timestamp: ts,
    payload: { outcome: 'acquisition', tier: 'promotion',
      retention_status: 'pending',
      retention_checkpoints: '24h/7d/30d pending wall-clock, fresh Terry-held seed+commitment each',
      promotion: 'none_separate_terry_tap',
      ceiling: 'promotion-tier custody claim, bounded deterministic family arena.promo4.routed_composed_bundle; not general intelligence, no public claim, no live promotion' } },
];
for (const s of steps) { const r = ledger.append(s);
  if (!r.ok) { console.error('REJECTED', s.type, r.reason); process.exit(1); } }
if (ledger.events[0].entry_hash !== existing.events[0].entry_hash) {
  console.error('GENESIS MISMATCH'); process.exit(1); }
const bad = ledger.append({ type: 'PROMOTION_APPROVED', capability_id: id, timestamp: ts, payload: {} });
const budget = L.budgetCheck(
  { unique_tasks: 1800, task_executions: 1800, repeated_runs: 0, spend_usd: 0 },
  { unique_tasks: 1200, task_executions: 1200, repeated_runs: 0, spend_usd: 0 });
Object.assign(budget, { unique_tasks: '1200/1800', repeated_runs: 0, spend_usd: 0 });
const out = { record: id, tier: 'promotion',
  status: 'scoring_complete_acquisition_recorded_retention_pending_promotion_none',
  events: ledger.events, audit: ledger.audit,
  negative_control_rejected: !bad.ok, state: ledger.state(id),
  chain: ledger.verifyChain(), budget, live_write: false };
fs.writeFileSync(path.join(appDir, 'arena-promo4-record.json'), JSON.stringify(out, null, 1) + '\n');
console.log(JSON.stringify({ state: out.state, chain: out.chain, budget,
  negative_control_rejected: out.negative_control_rejected,
  head: ledger.events[ledger.events.length - 1].entry_hash }, null, 1));
