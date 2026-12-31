// Append Promo6 scoring result to ledger record. Terry ran locally
// 2026-12-31 ~18:36 EST (output reported 18:36:47), reveal_verified,
// seed never seen by Mira, manifest 74/74 OK on Terry machine.
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
const L = require('../app/arena-ledger.js');
const appDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'app');
const id = 'arena.promo6.nested_grouped_bundle';
const tsCommit = '2026-12-31T18:33:20-05:00';
const ts = '2026-12-31T18:36:47-05:00'; // output report time; scorer emits no run timestamp
const custody = { option: 'terry_held_seed',
  context: 'arena.promo6.nested_grouped_bundle:scoring-v1',
  seed_commitment: '2e3889f4b16c924d79308e10fdd581658ca8da8e0cb73c23cc39e71b4a77fc8d',
  reveal_verified: true, seed_seen_by_mira: false, scoring_run: true,
  scoring_run_locally_by: 'terry', scoring_timestamp: ts,
  scoring_timestamp_note: 'output report time; scorer emits no run timestamp',
  manifest: '74/74 OK on Terry machine' };
const ledger = L.createLedger();
const steps = [
  { type: 'CAPABILITY_CANDIDATE_RECORDED', capability_id: id, timestamp: tsCommit,
    payload: { family: id,
      threshold_ref: 'prereg-2026-12-31-arena-promo6-nested-grouped-bundle#tcap',
      mechanism: 'app/arena-promo6.js@sha256:2f6cfe0ad71508dafccf0dd27a6827215bc8e76f6c6feb63f1e4b698dc3aa485',
      baseline: 'app/arena-promo5.js@sha256:8a948f89f8c9e55dba3893c52f4ae0cbcb2a3d7b6672fd595da7bc0d11f177e9',
      generator_scorer: 'scripts/arena-promo6.mjs@sha256:b4cbf0e3f6c67820f2305b2f5fad7b4fcab804fcb0b3bd9dcd0a03d0e720ab93',
      ledger: 'app/arena-ledger.js@sha256:aee558f15e2abf3b53830fffd2139bd0685fd84145f06fbc09b04315190567c1',
      custody_tooling: 'app/arena-custody.js@sha256:b54de0d21541a7108c34ed4b5deb17a93d2110c59a9079a2c36d8e21d61f2d06',
      preregistration: 'docs/prereg-2026-12-31-arena-promo6-nested-grouped-bundle.md@sha256:8289a0f5656e0b2e3b6292a124be43261855f0e487b8930c234630213d0894e7',
      tier: 'promotion',
      phase0_sha256: '38c25aceff9546782d2e618819ec5f5e7ad6952c26aff168a5788bf1d3457f4b',
      custody: { option: 'terry_held_seed', context: custody.context,
        seed_commitment: custody.seed_commitment, commitment_received: tsCommit,
        commitment_format_verified: '64-char lowercase hex', seed_seen_by_mira: false,
        scoring_run: false,
        scoring_mode: 'terry_runs_locally_seed_never_reaches_mira_output_counts_set_hashes_only' } } },
  { type: 'BASELINE_EVALUATED', capability_id: id, timestamp: ts,
    payload: { determination: 'baseline_lacked', system: 'arena-promo6', form: 'T0',
      n: 400, fully_completed: 0, correct_pass: 0, completed: 0, wrong_pass: 0, abstained: 400,
      set_hash: '598f6ddbe4b5e80149f68371dcae68142197207bc511516316a1c2a12eb343cd',
      components: '5/6 clearly_failed, wrong_pass possessed', tier: 'promotion', custody } },
  { type: 'CANDIDATE_EVALUATED', capability_id: id, timestamp: ts,
    payload: { determination: 'candidate_acquired', system: 'arena-promo6', form: 'T0',
      n: 400, fully_completed: 400, correct_pass: 400, completed: 400, wrong_pass: 0, abstained: 0,
      set_hash: '1c3a08151fffaf1eb24ed373643baa3bb2c3d3022794b984b536604ee3ac36cd',
      components: '6/6 possessed',
      transfer: { form: 'T1', n: 200, fully_completed: 200, correct_pass: 200, wrong_pass: 0, abstained: 0,
        set_hash: 'a355a6854ef023910dca8869f308b81d25c1ccbf810e74bc71b4e5b5d686993f',
        note: 'floors possessed; wrong_pass component inconclusive at n=200, descriptive preregistered' },
      retention_immediate: { form: 'T0', n: 200, fully_completed: 200, correct_pass: 200, wrong_pass: 0, abstained: 0,
        set_hash: '3237dd9852968277a7e1b5e907711a1ccde5aa1cf33eb9631068e9660b5c34fa',
        note: 'floors possessed; wrong_pass component inconclusive at n=200, descriptive preregistered' },
      tier: 'promotion', custody } },
  { type: 'CAPABILITY_OUTCOME_ASSIGNED', capability_id: id, timestamp: ts,
    payload: { outcome: 'acquisition', tier: 'promotion', retention_status: 'pending',
      retention_checkpoints: '24h/7d/30d pending wall-clock, fresh Terry-held seed+commitment each; never blocks other work',
      promotion: 'none_separate_terry_tap',
      ceiling: 'promotion-tier custody claim, bounded deterministic family arena.promo6.nested_grouped_bundle; not general intelligence, no public claim, no live promotion' } },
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
fs.writeFileSync(path.join(appDir, 'arena-promo6-record.json'), JSON.stringify(out, null, 1) + '\n');
console.log(JSON.stringify({ state: out.state, chain: out.chain, budget,
  negative_control_rejected: out.negative_control_rejected,
  head: ledger.events[ledger.events.length - 1].entry_hash }, null, 1));
