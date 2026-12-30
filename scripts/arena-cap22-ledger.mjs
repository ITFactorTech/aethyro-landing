// Ledger record arena.cap22.polynomials from executed counts.
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const L = require('../app/arena-ledger.js');
const ts = '2026-12-29T20:50:00-05:00';
const id = 'arena.cap22.polynomials';
const ledger = L.createLedger();
const steps = [
  { type:'CAPABILITY_CANDIDATE_RECORDED', capability_id:id, timestamp:ts,
    payload:{ family:id, threshold_ref:'prereg-2026-12-29-arena-cap22-polynomials-router-design#tcap',
      mechanism:'app/arena-cap22.js@sha256:87e33b3128edd6b58df7152f4ae642cce2d31f4ca4a51e74dbcd08d5c4a6b2dc',
      tier:'pilot', phase0_sha256:'38c25aceff9546782d2e618819ec5f5e7ad6952c26aff168a5788bf1d3457f4b' } },
  { type:'BASELINE_EVALUATED', capability_id:id, timestamp:ts,
    payload:{ determination:'baseline_lacked', n:400, fully_completed:0, correct_pass:0,
      wrong_pass:0, abstained:400,
      seed_hash:'3e648e43eb95589e9235b517ccd5d75cf3146eca926c93755be5273da00a8fe8',
      system:'arena-cap21@6beeb0b5' } },
  { type:'CANDIDATE_EVALUATED', capability_id:id, timestamp:ts,
    payload:{ determination:'candidate_acquired', n:400, fully_completed:400,
      correct_pass:400, wrong_pass:0, abstained:0,
      seed_hash:'fe3c117099878358a4ace6db1f36b8db2a7693f16931a65ee2fc66b1fcdf6c80',
      iteration1_fail:{ n:400, fully_completed:350, wrong_pass:0, abstained:50,
        determination:'candidate_not_acquired',
        seed_hash:'3decea6cedc1fda8279a4e6a2527ae87efb88f73915d52bc0635b60e7239e0bd',
        cause:'generator root coefficients outside [-20,20] scope (43 correct abstentions) + candidate parsePoly sign-sequence defect (7 abstentions); amendment disclosed pre-rerun, bars unchanged, sets burned' },
      transfer:{ form:'T1', n:200, fully_completed:200, wrong_pass:0,
        seed_hash:'aae995a0323b912ccf53acc6fa4301cb68583cd1bbda4114e309152e1af1dc37',
        note:'floors possessed; wrong_pass component inconclusive at n=200, descriptive only' },
      retention_immediate:{ n:200, fully_completed:200, wrong_pass:0,
        seed_hash:'de99efefaf07aa2e78c6a32efc0f005571ea2c7dec9ed006d4469b00bb0e9742',
        note:'fresh set; 24h/7d/30d wall-clock pending, not faked' } } },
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
  { unique_tasks:2000, task_executions:2000, repeated_runs:0, checker_executions:2032,
    agent_model_executions:0, human_hours:0.5, set_production_audit_hours:0.5, calendar_days:0, spend_usd:0 });
console.log(JSON.stringify({ record:id, events:ledger.events, audit:ledger.audit,
  negative_control_rejected:!bad.ok, state:ledger.state(id),
  chain:ledger.verifyChain(), budget }, null, 1));
