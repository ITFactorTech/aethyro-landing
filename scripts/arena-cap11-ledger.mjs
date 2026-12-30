// Build pilot-tier Capability Ledger record for arena.cap11 from
// already-executed evaluation counts (no task re-execution).
// Prereg: prereg-2026-12-29-arena-proof-card-cap11-logarithms.md Arm B.
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const L = require('../app/arena-ledger.js');
const ts = '2026-12-29T20:29:00-05:00';
const id = 'arena.cap11.logarithms';
const ledger = L.createLedger();
const steps = [
  { type:'CAPABILITY_CANDIDATE_RECORDED', capability_id:id, timestamp:ts,
    payload:{ family:id, threshold_ref:'prereg-2026-12-29-arena-proof-card-cap11-logarithms#tcap',
      mechanism:'app/arena-cap11.js@sha256:95170991ad095d3487da62efa3bf334e593fe7f9b6ab31f9b9a90ff4f9a54e2b',
      tier:'pilot',
      phase0_sha256:'38c25aceff9546782d2e618819ec5f5e7ad6952c26aff168a5788bf1d3457f4b' } },
  { type:'BASELINE_EVALUATED', capability_id:id, timestamp:ts,
    payload:{ determination:'baseline_lacked', n:400, fully_completed:0, correct_pass:0,
      wrong_pass:0, abstained:400,
      seed_hash:'01110dea6bf6b34e533cfcfbc5a812c0b9f94b1f000e7c3fcd1ca2598441a64d',
      system:'arena-cap10@81a1a8be' } },
  { type:'CANDIDATE_EVALUATED', capability_id:id, timestamp:ts,
    payload:{ determination:'candidate_acquired', n:400, fully_completed:400,
      correct_pass:400, wrong_pass:0, abstained:0,
      seed_hash:'5f5c71325a090d6ba516dd81c57ed453838b4b9b7a1e6181f9700242ba1f7697',
      transfer:{ form:'T1', n:200, fully_completed:200, wrong_pass:0,
        seed_hash:'bd004b956738bc93008864e0d05a2ffb6bedb337385c8342b0a73d5d1465ae88',
        note:'floors possessed; wrong_pass component inconclusive at n=200, descriptive only' },
      retention_immediate:{ n:200, fully_completed:200, wrong_pass:0,
        seed_hash:'90ccabf8d17a6775224c2d3740c6f141340fa51852befaf382809a20d8f9d938',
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
  { unique_tasks:1200, task_executions:1200, repeated_runs:0, checker_executions:1282,
    agent_model_executions:0, human_hours:0.5, set_production_audit_hours:0.5, calendar_days:0, spend_usd:0 });
console.log(JSON.stringify({ record:id, events:ledger.events, audit:ledger.audit,
  negative_control_rejected:!bad.ok, state:ledger.state(id),
  chain:ledger.verifyChain(), budget }, null, 1));
