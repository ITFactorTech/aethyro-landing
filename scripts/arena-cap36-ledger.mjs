// Ledger record arena.cap36.information_theory from executed counts.
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const L = require('../app/arena-ledger.js');
const ts = '2026-12-29T21:20:00-05:00';
const id = 'arena.cap36.information_theory';
const ledger = L.createLedger();
const steps = [
  { type:'CAPABILITY_CANDIDATE_RECORDED', capability_id:id, timestamp:ts,
    payload:{ family:id, threshold_ref:'prereg-2026-12-29-arena-cap36-information-theory#tcap',
      mechanism:'app/arena-cap36.js@sha256:09106f2e809830a9fb0baebd9f507055be0cadee5e2e044c8dabb459a4a9399d',
      tier:'pilot', phase0_sha256:'38c25aceff9546782d2e618819ec5f5e7ad6952c26aff168a5788bf1d3457f4b' } },
  { type:'BASELINE_EVALUATED', capability_id:id, timestamp:ts,
    payload:{ determination:'baseline_lacked', n:400, fully_completed:0, correct_pass:0,
      wrong_pass:0, abstained:400,
      seed_hash:'1e38da068a7eb16db9957e0939bfa5467d13771403fea37b2c47275d5564788b',
      system:'arena-cap35@34dc7e9f' } },
  { type:'CANDIDATE_EVALUATED', capability_id:id, timestamp:ts,
    payload:{ determination:'candidate_acquired', n:400, fully_completed:400,
      correct_pass:400, wrong_pass:0, abstained:0,
      seed_hash:'c8bf43c600758e687bd15a328a571d4df6ba4d349f1d1cc8438e86c8c74d0a3e',
      transfer:{ form:'T1', n:200, fully_completed:200, wrong_pass:0, abstained:0,
        seed_hash:'6df33878e84e78900c2982570770b3614e31fc6c06fddf01d0d928f3123518df',
        note:'floors possessed; wrong_pass inconclusive at n=200; descriptive only, not laundered' },
      retention_immediate:{ n:200, fully_completed:200, wrong_pass:0, abstained:0,
        seed_hash:'06e6065a18fb93074d8cd6f91cf338724e01339dd8993eaaeeae452e6c8fde0c',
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
  { unique_tasks:1200, task_executions:1200, repeated_runs:0, checker_executions:1241,
    agent_model_executions:0, human_hours:0.5, set_production_audit_hours:0.5, calendar_days:0, spend_usd:0 });
console.log(JSON.stringify({ record:id, events:ledger.events, audit:ledger.audit,
  negative_control_rejected:!bad.ok, state:ledger.state(id),
  chain:ledger.verifyChain(), budget }, null, 1));
