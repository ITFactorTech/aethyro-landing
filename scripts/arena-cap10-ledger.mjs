// Build pilot-tier Capability Ledger record for arena.cap10 from
// already-executed evaluation counts (no task re-execution).
// Prereg: prereg-2026-12-29-arena-custody-rehearsal-cap10-sequences.md
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const L = require('../app/arena-ledger.js');
const ts = '2026-12-29T20:28:00-05:00';
const id = 'arena.cap10.sequences';
const ledger = L.createLedger();
const steps = [
  { type:'CAPABILITY_CANDIDATE_RECORDED', capability_id:id, timestamp:ts,
    payload:{ family:id, threshold_ref:'prereg-2026-12-29-arena-custody-rehearsal-cap10-sequences#tcap',
      mechanism:'app/arena-cap10.js@sha256:81a1a8be087658276fc6bbac33609c9fb70e111884a280d06e98ef4538ab6e7a',
      tier:'pilot',
      custody_rehearsal:'app/arena-custody-rehearsal-record.json (dummy seed, mechanics only, upgrades nothing)',
      phase0_sha256:'38c25aceff9546782d2e618819ec5f5e7ad6952c26aff168a5788bf1d3457f4b' } },
  { type:'BASELINE_EVALUATED', capability_id:id, timestamp:ts,
    payload:{ determination:'baseline_lacked', n:400, fully_completed:0, correct_pass:0,
      wrong_pass:0, abstained:400,
      seed_hash:'879aa4f68b48aa383c758864ec4bc1a825dd00a0183b7ec79cee9daf6f8df003',
      system:'arena-cap9@fe4b3912' } },
  { type:'CANDIDATE_EVALUATED', capability_id:id, timestamp:ts,
    payload:{ determination:'candidate_acquired', n:400, fully_completed:400,
      correct_pass:400, wrong_pass:0, abstained:0,
      seed_hash:'338cf49370c3d862847372704e5b18d50b4f22cf0221eac82882ec015881a4b8',
      transfer:{ form:'T1', n:200, fully_completed:200, wrong_pass:0,
        seed_hash:'f918d7579fd8253a9f18301396252f6fba4c98ae6f3ca44b6c03166743e241ba',
        note:'floors possessed; wrong_pass component inconclusive at n=200, descriptive only' },
      retention_immediate:{ n:200, fully_completed:200, wrong_pass:0,
        seed_hash:'5ce7fb254a6e200fea3248ae446675349f5100855b042e0bbd3f39f8d902a766',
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
  { unique_tasks:1200, task_executions:1200, repeated_runs:0, checker_executions:1270,
    agent_model_executions:0, human_hours:0.5, set_production_audit_hours:0.5, calendar_days:0, spend_usd:0 });
console.log(JSON.stringify({ record:id, events:ledger.events, audit:ledger.audit,
  negative_control_rejected:!bad.ok, state:ledger.state(id),
  chain:ledger.verifyChain(), budget }, null, 1));
