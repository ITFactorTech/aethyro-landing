// Append Promo Ultimate scoring result to ledger record. Terry ran locally
// 2026-12-31 ~18:46 EST (output reported 18:46:06), reveal_verified,
// seed never seen by Mira, manifest 78/78 OK on Terry machine.
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
const L = require('../app/arena-ledger.js');
const appDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'app');
const id = 'arena.promo_ultimate.elites_real_schema';
const tsCommit = '2026-12-31T18:43:25-05:00';
const ts = '2026-12-31T18:46:06-05:00'; // output report time; scorer emits no run timestamp
const custody = { option: 'terry_held_seed',
  context: 'arena.promo_ultimate.elites_real_schema:scoring-v1',
  seed_commitment: '15d0216d9ee325e57ff2bcefd5b07150dda7e5ca30bc8752375096af3027853f',
  reveal_verified: true, seed_seen_by_mira: false, scoring_run: true,
  scoring_run_locally_by: 'terry', scoring_timestamp: ts,
  scoring_timestamp_note: 'output report time; scorer emits no run timestamp',
  manifest: '78/78 OK on Terry machine' };
const ledger = L.createLedger();
const steps = [
  { type: 'CAPABILITY_CANDIDATE_RECORDED', capability_id: id, timestamp: tsCommit,
    payload: { family: id,
      threshold_ref: 'prereg-2026-12-31-arena-promo-ultimate-elites#tcap',
      mechanism: 'app/arena-promo-ultimate.js@sha256:d1760b4575c6bca1c794a598f578efba89dd9defc11435b8d88bf78d230ec81e',
      baseline: 'app/arena-promo6.js@sha256:2f6cfe0ad71508dafccf0dd27a6827215bc8e76f6c6feb63f1e4b698dc3aa485',
      sources: 'app/arena-promo-ultimate-sources.json@sha256:b3e61eef879247a6ff21d6cec334ce9842fe4796e75a24ea361894b78d86e9a1 bundle_sha256:65320b09e7a759ddb80c0b3ebb9285501f0581bf2706a11255578290916bd4bf (SEC/SAM/arXiv/OpenAlex schema docs, quarantined/cited; synthetic instances, not live records)',
      generator_scorer: 'scripts/arena-promo-ultimate.mjs@sha256:362648c7bbb2228237e43db4947d4edae5733bdc888aa5fec66baedc0b3d2672',
      ledger: 'app/arena-ledger.js@sha256:aee558f15e2abf3b53830fffd2139bd0685fd84145f06fbc09b04315190567c1',
      custody_tooling: 'app/arena-custody.js@sha256:b54de0d21541a7108c34ed4b5deb17a93d2110c59a9079a2c36d8e21d61f2d06',
      preregistration: 'docs/prereg-2026-12-31-arena-promo-ultimate-elites.md@sha256:c176b099cdbd897f6000dd7540762bfbab68a07bbb4d4855a430a210c39e5a61',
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
      set_hash: 'd8bca7305ae9742eaa18beb85adccd4fc9cb55f0688a1dd115e0e20a79505f0e',
      components: '5/6 clearly_failed, wrong_pass possessed', tier: 'promotion', custody } },
  { type: 'CANDIDATE_EVALUATED', capability_id: id, timestamp: ts,
    payload: { determination: 'candidate_acquired', system: 'arena-promo-ultimate', form: 'T0',
      n: 400, fully_completed: 400, correct_pass: 400, completed: 400, wrong_pass: 0, abstained: 0,
      set_hash: '44c36bcac84eee7f61e7463e5fe819232935b60fcbb5c77ca2b874b06f890fdc',
      components: '6/6 possessed',
      transfer: { form: 'T1', n: 200, fully_completed: 200, correct_pass: 200, wrong_pass: 0, abstained: 0,
        set_hash: '82cda9d1de07e554f5e3463ec5007eea2feae14b5c9985690f5edc5522594bca',
        note: 'floors possessed; wrong_pass component inconclusive at n=200, descriptive preregistered' },
      retention_immediate: { form: 'T0', n: 200, fully_completed: 200, correct_pass: 200, wrong_pass: 0, abstained: 0,
        set_hash: '116bacc0958e0fe0a7a3861dc1b30992584ca7efb114961195ef582ec6076207',
        note: 'floors possessed; wrong_pass component inconclusive at n=200, descriptive preregistered' },
      tier: 'promotion', custody } },
  { type: 'CAPABILITY_OUTCOME_ASSIGNED', capability_id: id, timestamp: ts,
    payload: { outcome: 'acquisition', tier: 'promotion', retention_status: 'pending',
      retention_checkpoints: '24h/7d/30d pending wall-clock, fresh Terry-held seed+commitment each; never blocks other work',
      promotion: 'none_separate_terry_tap',
      ceiling: 'promotion-tier custody claim, bounded deterministic family arena.promo_ultimate.elites_real_schema (real SEC/SAM/arXiv/OpenAlex schemas, synthetic instances, not live-data verification); not general intelligence, no public claim, no live promotion' } },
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
fs.writeFileSync(path.join(appDir, 'arena-promo-ultimate-record.json'), JSON.stringify(out, null, 1) + '\n');
console.log(JSON.stringify({ state: out.state, chain: out.chain, budget,
  negative_control_rejected: out.negative_control_rejected,
  head: ledger.events[ledger.events.length - 1].entry_hash }, null, 1));
