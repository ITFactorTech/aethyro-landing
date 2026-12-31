// Ledger record arena.cap20.linear_inequalities from executed counts.
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const L = require('../app/arena-ledger.js');
const ts = '2026-12-29T20:46:00-05:00';
const id = 'arena.cap20.linear_inequalities';
const ledger = L.createLedger();
const steps = [
  { type:'CAPABILITY_CANDIDATE_RECORDED', capability_id:id, timestamp:ts,
    payload:{ family:id, threshold_ref:'prereg-2026-12-29-arena-compose4-cap20-inequalities#tcap',
      mechanism:'app/arena-cap20.js@sha256:97df5d56405134ceea35da5a09e4b2a3474c7cc91cffb2cde5567612159136bd',
      tier:'pilot', phase0_sha256:'38c25aceff9546782d2e618819ec5f5e7ad6952c26aff168a5788bf1d3457f4b' } },
  { type:'BASELINE_EVALUATED', capability_id:id, timestamp:ts,
    payload:{ determination:'baseline_lacked', n:400, fully_completed:0, correct_pass:0,
      wrong_pass:0, abstained:400,
      seed_hash:'cc0b199ef92c2d0b2802301214ea1fa828fe33fc93e98432b4b1f1c97ad85f99',
      system:'arena-compose4@636a7096' } },
  { type:'CANDIDATE_EVALUATED', capability_id:id, timestamp:ts,
    payload:{ determination:'candidate_acquired', n:400, fully_completed:399,
      correct_pass:399, wrong_pass:0, abstained:1,
      seed_hash:'6e2d815ea008a83a3cc3e010b8dd8c7559adee2d78cbfd570e79c7e301cafecb',
      generator_defect:'one off-by-one trap claimed k=31 outside scope lock [-30,30]; candidate correctly abstained; gate still all-possessed; result stands as earned, no rerun, set spent; future sets clamp trap to scope',
      transfer:{ form:'T1', n:200, fully_completed:200, wrong_pass:0,
        seed_hash:'ff5285a701b6c2eb9c6a9cc2e1cd12c8c8987ab58862a2d9afdf19cac89e5c2a',
        note:'floors possessed; wrong_pass component inconclusive at n=200, descriptive only' },
      retention_immediate:{ n:200, fully_completed:200, wrong_pass:0,
        seed_hash:'570725dc4ecde188b6d1235cecab849990894bf399d59fe821d81c51dda21c67',
        note:'fresh set; 24h/7d/30d wall-clock pending, not faked' } } },
  { type:'CAPABILITY_OUTCOME_ASSIGNED', capability_id:id, timestamp:ts,
    payload:{ outcome:'acquisition', tier:'pilot',
      ceiling:'pilot tier, author-generated templates, bounded family; not general intelligence, not promotion-tier, no public claim' } },
];
for (const s of steps) { const r=ledger.append(s);
  if(!r.ok){ console.error('REJECTED',s.type,r.reason); process.exit(1); } }
const bad = ledger.append({ type:'PROMOTION_APPROVED', capability_id:id, timestamp:ts, payload:{} });
const budget = L.budgetCheck(
  { unique_tasks:1400, task_executions:1400, repeated_runs:0, checker_executions:1700,
    agent_model_executions:0, human_hours:2, set_production_audit_hours:1, calendar_days:31, spend_usd:0 },
  { unique_tasks:1200, task_executions:1200, repeated_runs:0, checker_executions:1221,
    agent_model_executions:0, human_hours:0.5, set_production_audit_hours:0.5, calendar_days:0, spend_usd:0 });
console.log(JSON.stringify({ record:id, events:ledger.events, audit:ledger.audit,
  negative_control_rejected:!bad.ok, state:ledger.state(id),
  chain:ledger.verifyChain(), budget }, null, 1));
