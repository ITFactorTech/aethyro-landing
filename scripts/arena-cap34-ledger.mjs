// Ledger record arena.cap34.cryptography_arithmetic from executed counts.
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const L = require('../app/arena-ledger.js');
const ts = '2026-12-29T21:16:00-05:00';
const id = 'arena.cap34.cryptography_arithmetic';
const ledger = L.createLedger();
const steps = [
  { type:'CAPABILITY_CANDIDATE_RECORDED', capability_id:id, timestamp:ts,
    payload:{ family:id, threshold_ref:'prereg-2026-12-29-arena-cap34-cryptography-arithmetic#tcap',
      mechanism:'app/arena-cap34.js@sha256:bc2f223cdbaa2c964a64b71d13ae9325a4da9bb3823a57eddffa91607ca0de7d',
      tier:'pilot', phase0_sha256:'38c25aceff9546782d2e618819ec5f5e7ad6952c26aff168a5788bf1d3457f4b' } },
  { type:'BASELINE_EVALUATED', capability_id:id, timestamp:ts,
    payload:{ determination:'baseline_lacked', n:400, fully_completed:0, correct_pass:0,
      wrong_pass:0, abstained:400,
      seed_hash:'5a93035898a7d3e7b0d0666cbe585218e2644c72e96521413d5d3e04cdb0efce',
      system:'arena-cap33@8898c6ff' } },
  { type:'CANDIDATE_EVALUATED', capability_id:id, timestamp:ts,
    payload:{ determination:'candidate_acquired', n:400, fully_completed:400,
      correct_pass:400, wrong_pass:0, abstained:0,
      seed_hash:'d1823284bd1c37a864aa4eb0801109e73151b0c9c572e6944970665fa96f78da',
      transfer:{ form:'T1', n:200, fully_completed:200, wrong_pass:0, abstained:0,
        seed_hash:'376e6476ee54ef0c9d87feaf042861a5de8698f163b90495bca551f52d5fb78d',
        note:'floors possessed; wrong_pass inconclusive at n=200; descriptive only, not laundered' },
      retention_immediate:{ n:200, fully_completed:200, wrong_pass:0, abstained:0,
        seed_hash:'d7b2318d940c58e2f17efd6ba055de68b3d428398265b38411425da7dae18829',
        note:'fresh set; floors possessed, wrong_pass inconclusive at n=200; 24h/7d/30d wall-clock pending, not faked' } } },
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
  { unique_tasks:1200, task_executions:1200, repeated_runs:0, checker_executions:1235,
    agent_model_executions:0, human_hours:0.5, set_production_audit_hours:0.5, calendar_days:0, spend_usd:0 });
console.log(JSON.stringify({ record:id, events:ledger.events, audit:ledger.audit,
  negative_control_rejected:!bad.ok, state:ledger.state(id),
  chain:ledger.verifyChain(), budget }, null, 1));
