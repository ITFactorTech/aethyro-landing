// Ledger record arena.cap40.game_theory from executed counts.
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const L = require('../app/arena-ledger.js');
const ts = '2026-12-29T21:29:00-05:00';
const id = 'arena.cap40.game_theory';
const ledger = L.createLedger();
const steps = [
  { type:'CAPABILITY_CANDIDATE_RECORDED', capability_id:id, timestamp:ts,
    payload:{ family:id, threshold_ref:'prereg-2026-12-29-arena-cap40-game-theory#tcap',
      mechanism:'app/arena-cap40.js@sha256:d66b29a2453c72f200b7ff67da7837503c19e652875dd0b7b0f00c2a8c789813',
      tier:'pilot', phase0_sha256:'38c25aceff9546782d2e618819ec5f5e7ad6952c26aff168a5788bf1d3457f4b' } },
  { type:'BASELINE_EVALUATED', capability_id:id, timestamp:ts,
    payload:{ determination:'baseline_lacked', n:400, fully_completed:0, correct_pass:0,
      wrong_pass:0, abstained:400,
      seed_hash:'d6d79fadc8f86de04a939f583b88e9bb44df38f7ed9493d247fd22393ddbb3cc',
      system:'arena-cap39@347a6bc2' } },
  { type:'CANDIDATE_EVALUATED', capability_id:id, timestamp:ts,
    payload:{ determination:'candidate_acquired', n:400, fully_completed:400,
      correct_pass:400, wrong_pass:0, abstained:0,
      seed_hash:'8963e81feb8b322b0cfcb39d1ecce9c223d032697fc5cc6e316b063985498113',
      transfer:{ form:'T1', n:200, fully_completed:200, wrong_pass:0, abstained:0,
        seed_hash:'7b015f71715bf66389ea800f77e467aa14cb90e1c60d368c9b7851adaa14de58',
        note:'floors possessed; wrong_pass inconclusive at n=200; descriptive only, not laundered' },
      retention_immediate:{ n:200, fully_completed:200, wrong_pass:0, abstained:0,
        seed_hash:'5bd47da4745edff7042a18e559d48f2a6dbfc6c692658ed872480cb9eee18c3f',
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
  { unique_tasks:1200, task_executions:1200, repeated_runs:0, checker_executions:1249,
    agent_model_executions:0, human_hours:0.5, set_production_audit_hours:0.5, calendar_days:0, spend_usd:0 });
console.log(JSON.stringify({ record:id, events:ledger.events, audit:ledger.audit,
  negative_control_rejected:!bad.ok, state:ledger.state(id),
  chain:ledger.verifyChain(), budget }, null, 1));
