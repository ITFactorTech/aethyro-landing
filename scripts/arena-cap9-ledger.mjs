// Build pilot-tier Capability Ledger record for arena.cap9 from
// already-executed evaluation counts (no task re-execution).
// Prereg: prereg-2026-12-29-arena-cap9-statistics-organic-intake.md
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const L = require('../app/arena-ledger.js');
const ts = '2026-12-29T20:26:00-05:00';
const id = 'arena.cap9.statistics';
const ledger = L.createLedger();
const steps = [
  { type:'CAPABILITY_CANDIDATE_RECORDED', capability_id:id, timestamp:ts,
    payload:{ family:id, threshold_ref:'prereg-2026-12-29-arena-cap9-statistics-organic-intake#tcap',
      mechanism:'app/arena-cap9.js@sha256:fe4b3912ff7462260ffbdab370bbd9cc617411829ac69ba7ca48129da5283fdb',
      tier:'pilot',
      phase0_sha256:'38c25aceff9546782d2e618819ec5f5e7ad6952c26aff168a5788bf1d3457f4b' } },
  { type:'BASELINE_EVALUATED', capability_id:id, timestamp:ts,
    payload:{ determination:'baseline_lacked', n:400, fully_completed:0, correct_pass:0,
      wrong_pass:0, abstained:400,
      seed_hash:'293bb8a693c9a7b238c912ebf679f29881c9a4b3e11a0a434387642587cbd3ca',
      system:'arena-cap8@97f38f83' } },
  { type:'CANDIDATE_EVALUATED', capability_id:id, timestamp:ts,
    payload:{ determination:'candidate_acquired', n:400, fully_completed:400,
      correct_pass:400, wrong_pass:0, abstained:0,
      seed_hash:'d2fe2a6f1f4e2e4e306b0b24832b8768eb5bc183b7d4cffec061cae44ba8fda5',
      transfer:{ form:'T1', n:200, fully_completed:200, wrong_pass:0,
        seed_hash:'f37fb4db85d4e54f34b5c0632e79df1c82b29308f362f387bf8373e8f66e6165',
        note:'floors possessed; wrong_pass component inconclusive at n=200, descriptive only' },
      retention_immediate:{ n:200, fully_completed:200, wrong_pass:0,
        seed_hash:'f4ba5a88766451f0df42ef374ac19d0704a7e5dcd5924626d60d7561c699e42b',
        note:'fresh set; 24h/7d/30d wall-clock pending, not faked' } } },
  { type:'CAPABILITY_OUTCOME_ASSIGNED', capability_id:id, timestamp:ts,
    payload:{ outcome:'acquisition', tier:'pilot',
      ceiling:'pilot tier, author-generated templates, bounded family; not general intelligence, not promotion-tier, no public claim' } },
];
for (const s of steps) { const r=ledger.append(s);
  if(!r.ok){ console.error('REJECTED',s.type,r.reason); process.exit(1); } }
const bad = ledger.append({ type:'PROMOTION_APPROVED', capability_id:id, timestamp:ts, payload:{} });
const budget = L.budgetCheck(
  { unique_tasks:1400, task_executions:1400, repeated_runs:0, checker_executions:1600,
    agent_model_executions:0, human_hours:2, set_production_audit_hours:1, calendar_days:31, spend_usd:0 },
  { unique_tasks:1200, task_executions:1200, repeated_runs:0, checker_executions:1222,
    agent_model_executions:0, human_hours:0.5, set_production_audit_hours:0.5, calendar_days:0, spend_usd:0 });
console.log(JSON.stringify({ record:id, events:ledger.events, audit:ledger.audit,
  negative_control_rejected:!bad.ok, state:ledger.state(id),
  chain:ledger.verifyChain(), budget }, null, 1));
