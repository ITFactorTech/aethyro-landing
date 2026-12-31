// Ledger record arena.cap32.binary_arithmetic from executed counts.
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const L = require('../app/arena-ledger.js');
const ts = '2026-12-29T21:12:00-05:00';
const id = 'arena.cap32.binary_arithmetic';
const ledger = L.createLedger();
const steps = [
  { type:'CAPABILITY_CANDIDATE_RECORDED', capability_id:id, timestamp:ts,
    payload:{ family:id, threshold_ref:'prereg-2026-12-29-arena-cap32-binary-arithmetic#tcap',
      mechanism:'app/arena-cap32.js@sha256:d507d8fa757056bafb22c76c0b60d50438b09a96f85176a6c20b5d83d0f9debb',
      tier:'pilot', phase0_sha256:'38c25aceff9546782d2e618819ec5f5e7ad6952c26aff168a5788bf1d3457f4b' } },
  { type:'BASELINE_EVALUATED', capability_id:id, timestamp:ts,
    payload:{ determination:'baseline_lacked', n:400, fully_completed:0, correct_pass:0,
      wrong_pass:0, abstained:400,
      seed_hash:'75330858f34a8afc897f660ef7448e9d8e8a993975a4ef69e05ca5906330324b',
      system:'arena-cap31@93c4b083' } },
  { type:'CANDIDATE_EVALUATED', capability_id:id, timestamp:ts,
    payload:{ determination:'candidate_acquired', n:400, fully_completed:400,
      correct_pass:400, wrong_pass:0, abstained:0,
      seed_hash:'5ea4d37d92d59793e3311415c2753d045872eb73d7b15ec5994550fb36f8d385',
      iteration1:{ candidate_n:400, fully_completed:395, wrong_pass:0, abstained:5,
        transfer_n:200, transfer_fully_completed:195,
        retention_n:200, retention_fully_completed:196,
        cause:'candidate internal 12-bit claim-length cap abstained on preregistered long traps; claim bound raised to 32 bits, bars unchanged, sets burned, budget ceilings raised pre-iteration-2' },
      transfer:{ form:'T1', n:200, fully_completed:200, wrong_pass:0, abstained:0,
        seed_hash:'db7aff791375a7f3da14f2888be48b4f4aee432c6f7c90bd15008f314856e638',
        note:'floors possessed; wrong_pass inconclusive at n=200; descriptive only, not laundered' },
      retention_immediate:{ n:200, fully_completed:200, wrong_pass:0, abstained:0,
        seed_hash:'3eb634062803e1fd16c654263f03c43c01bd94d39636df15c6a2f3a2ed7ab8da',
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
  { unique_tasks:2000, task_executions:2000, repeated_runs:0, checker_executions:2032,
    agent_model_executions:0, human_hours:0.5, set_production_audit_hours:0.5, calendar_days:0, spend_usd:0 });
console.log(JSON.stringify({ record:id, events:ledger.events, audit:ledger.audit,
  negative_control_rejected:!bad.ok, state:ledger.state(id),
  chain:ledger.verifyChain(), budget }, null, 1));
