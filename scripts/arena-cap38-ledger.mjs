// Ledger record arena.cap38.bayesian_inference from executed counts.
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const L = require('../app/arena-ledger.js');
const ts = '2026-12-29T21:24:00-05:00';
const id = 'arena.cap38.bayesian_inference';
const ledger = L.createLedger();
const steps = [
  { type:'CAPABILITY_CANDIDATE_RECORDED', capability_id:id, timestamp:ts,
    payload:{ family:id, threshold_ref:'prereg-2026-12-29-arena-cap38-bayesian-inference#tcap',
      mechanism:'app/arena-cap38.js@sha256:921f7f6f79462c7c8217959e446e4ef2ae660f6cfa903b26894dc90639256be1',
      tier:'pilot', phase0_sha256:'38c25aceff9546782d2e618819ec5f5e7ad6952c26aff168a5788bf1d3457f4b' } },
  { type:'BASELINE_EVALUATED', capability_id:id, timestamp:ts,
    payload:{ determination:'baseline_lacked', n:400, fully_completed:0, correct_pass:0,
      wrong_pass:0, abstained:400,
      seed_hash:'c1f6cf8d1d83bf18738fff2537256d852fbbc689acdee840c06d566a8654c516',
      system:'arena-cap37@e82dc342' } },
  { type:'CANDIDATE_EVALUATED', capability_id:id, timestamp:ts,
    payload:{ determination:'candidate_acquired', n:400, fully_completed:400,
      correct_pass:400, wrong_pass:0, abstained:0,
      seed_hash:'2b5855431b1c2c284a4c27ddd7a7dee943e0b0f3de85e218317cb7d05588ffaf',
      iteration1_fail:{ candidate_n:400, fully_completed:386, wrong_pass:0, abstained:14,
        transfer_n:200, transfer_fully_completed:194,
        retention_n:200, retention_fully_completed:194,
        determination:'inconclusive',
        cause:'generator odds list included denominator 1, rendering integer prior odds outside preregistered scope lock; candidate correctly abstained; generator odds denominator >=2, candidate unchanged, bars unchanged, sets burned, budget ceilings raised pre-iteration-2' },
      transfer:{ form:'T1', n:200, fully_completed:200, wrong_pass:0, abstained:0,
        seed_hash:'8e7fefc1d5e7ad6f9f96779d8c5073b29c234abacf86488b6d11ede5f10df974',
        note:'floors possessed; wrong_pass inconclusive at n=200; descriptive only, not laundered' },
      retention_immediate:{ n:200, fully_completed:200, wrong_pass:0, abstained:0,
        seed_hash:'daee1dfa3482e3429de983d4e37819bf77103b3119effee949ac9c0df5b8d45c',
        note:'fresh set; floors possessed, wrong_pass inconclusive at n=200; 24h/7d/30d wall-clock pending, not faked' } } },
  { type:'CAPABILITY_OUTCOME_ASSIGNED', capability_id:id, timestamp:ts,
    payload:{ outcome:'acquisition', tier:'pilot',
      ceiling:'pilot tier, author-generated templates, bounded family; not general intelligence, not promotion-tier, no public claim' } },
];
for (const s of steps) { const r=ledger.append(s);
  if(!r.ok){ console.error('REJECTED',s.type,r.reason); process.exit(1); } }
const bad = ledger.append({ type:'PROMOTION_APPROVED', capability_id:id, timestamp:ts, payload:{} });
const budget = L.budgetCheck(
  { unique_tasks:2200, task_executions:2200, repeated_runs:0, checker_executions:2500,
    agent_model_executions:0, human_hours:2, set_production_audit_hours:1, calendar_days:31, spend_usd:0 },
  { unique_tasks:2000, task_executions:2000, repeated_runs:0, checker_executions:2039,
    agent_model_executions:0, human_hours:0.5, set_production_audit_hours:0.5, calendar_days:0, spend_usd:0 });
console.log(JSON.stringify({ record:id, events:ledger.events, audit:ledger.audit,
  negative_control_rejected:!bad.ok, state:ledger.state(id),
  chain:ledger.verifyChain(), budget }, null, 1));
