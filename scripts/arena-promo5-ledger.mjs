// Append Promo5 scoring result to ledger record. Terry ran locally
// 2026-12-31 ~17:30 EST (output reported 17:30:02), reveal_verified,
// seed never seen by Mira, manifest 71/71 OK on Terry machine.
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
const L = require('../app/arena-ledger.js');
const appDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'app');
const id = 'arena.promo5.disjunctive_routed_bundle';
const tsCommit = '2026-12-31T17:26:42-05:00';
const ts = '2026-12-31T17:30:02-05:00'; // output report time; scorer emits no run timestamp
const custody = { option: 'terry_held_seed',
  context: 'arena.promo5.disjunctive_routed_bundle:scoring-v1',
  seed_commitment: '06d9f5f727a10d0570198a3833e82ce6137b683de41af0ad072ca20ee535b8ad',
  reveal_verified: true, seed_seen_by_mira: false, scoring_run: true,
  scoring_run_locally_by: 'terry', scoring_timestamp: ts,
  scoring_timestamp_note: 'output report time; scorer emits no run timestamp',
  manifest: '71/71 OK on Terry machine' };
const ledger = L.createLedger();
const steps = [
  { type: 'CAPABILITY_CANDIDATE_RECORDED', capability_id: id, timestamp: tsCommit,
    payload: { family: id,
      threshold_ref: 'prereg-2026-12-31-arena-promo5-disjunctive-routed-bundle#tcap',
      mechanism: 'app/arena-promo5.js@sha256:8a948f89f8c9e55dba3893c52f4ae0cbcb2a3d7b6672fd595da7bc0d11f177e9',
      baseline: 'app/arena-promo4.js@sha256:3d690d1286464490b8ee8243a81ce45cb83bbd16ca6c8f3ec9c229c2a6d2edca',
      generator_scorer: 'scripts/arena-promo5.mjs@sha256:afac5468eef82e625abed4547821f0df49874a5e37832cb240cf11833804f5a9',
      ledger: 'app/arena-ledger.js@sha256:aee558f15e2abf3b53830fffd2139bd0685fd84145f06fbc09b04315190567c1',
      custody_tooling: 'app/arena-custody.js@sha256:b54de0d21541a7108c34ed4b5deb17a93d2110c59a9079a2c36d8e21d61f2d06',
      preregistration: 'docs/prereg-2026-12-31-arena-promo5-disjunctive-routed-bundle.md@sha256:00176f14ab831253824a379a8c91f91b1f293bb0dec7c8f8904d246ed6b49e18',
      tier: 'promotion',
      phase0_sha256: '38c25aceff9546782d2e618819ec5f5e7ad6952c26aff168a5788bf1d3457f4b',
      custody: { option: 'terry_held_seed', context: custody.context,
        seed_commitment: custody.seed_commitment, commitment_received: tsCommit,
        commitment_format_verified: '64-char lowercase hex', seed_seen_by_mira: false,
        scoring_run: false,
        scoring_mode: 'terry_runs_locally_seed_never_reaches_mira_output_counts_set_hashes_only' } } },
  { type: 'BASELINE_EVALUATED', capability_id: id, timestamp: ts,
    payload: { determination: 'baseline_lacked', system: 'arena-promo4', form: 'T0',
      n: 400, fully_completed: 0, correct_pass: 0, completed: 0, wrong_pass: 0, abstained: 400,
      set_hash: '8efb527a4c05c68d2979a5d1080c0b09d5abb1d0543fcd6827def790861ed9b3',
      components: '5/6 clearly_failed, wrong_pass possessed', tier: 'promotion', custody } },
  { type: 'CANDIDATE_EVALUATED', capability_id: id, timestamp: ts,
    payload: { determination: 'candidate_acquired', system: 'arena-promo5', form: 'T0',
      n: 400, fully_completed: 400, correct_pass: 400, completed: 400, wrong_pass: 0, abstained: 0,
      set_hash: '2ae31f1b5019c88a42f12e7f0dbb6e4c518a471f6f327baae1a1e6cd8a4838c7',
      components: '6/6 possessed',
      transfer: { form: 'T1', n: 200, fully_completed: 200, correct_pass: 200, wrong_pass: 0, abstained: 0,
        set_hash: '24ce9acae759e125b59250e5e485510945f0f7a45507608de56461c7b5622b07',
        note: 'floors possessed; wrong_pass component inconclusive at n=200, descriptive preregistered' },
      retention_immediate: { form: 'T0', n: 200, fully_completed: 200, correct_pass: 200, wrong_pass: 0, abstained: 0,
        set_hash: '8ce7e2d8a42da9edb808c2a1f5af6b660ded17973df9ffcdb581657998f5544a',
        note: 'floors possessed; wrong_pass component inconclusive at n=200, descriptive preregistered' },
      tier: 'promotion', custody } },
  { type: 'CAPABILITY_OUTCOME_ASSIGNED', capability_id: id, timestamp: ts,
    payload: { outcome: 'acquisition', tier: 'promotion', retention_status: 'pending',
      retention_checkpoints: '24h/7d/30d pending wall-clock, fresh Terry-held seed+commitment each; never blocks other work',
      promotion: 'none_separate_terry_tap',
      ceiling: 'promotion-tier custody claim, bounded deterministic family arena.promo5.disjunctive_routed_bundle; not general intelligence, no public claim, no live promotion' } },
];
for (const s of steps) { const r = ledger.append(s);
  if (!r.ok) { console.error('REJECTED', s.type, r.reason); process.exit(1); } }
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
fs.writeFileSync(path.join(appDir, 'arena-promo5-record.json'), JSON.stringify(out, null, 1) + '\n');
console.log(JSON.stringify({ state: out.state, chain: out.chain, budget,
  negative_control_rejected: out.negative_control_rejected,
  head: ledger.events[ledger.events.length - 1].entry_hash }, null, 1));
