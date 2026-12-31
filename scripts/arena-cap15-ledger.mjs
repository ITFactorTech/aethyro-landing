// Build pilot-tier Capability Ledger record for arena.cap15 from
// already-executed evaluation counts (no task re-execution).
// Prereg: prereg-2026-12-29-arena-cap15-vectors-seasons-design.md Arm B
// (+ Amendment 1: iteration-1 FAIL preserved in payload).
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const L = require('../app/arena-ledger.js');
const ts = '2026-12-29T20:37:00-05:00';
const id = 'arena.cap15.vectors';
const ledger = L.createLedger();
const steps = [
  { type:'CAPABILITY_CANDIDATE_RECORDED', capability_id:id, timestamp:ts,
    payload:{ family:id, threshold_ref:'prereg-2026-12-29-arena-cap15-vectors-seasons-design#tcap',
      mechanism:'app/arena-cap15.js@sha256:5ac768b06a886ca15733ddcd932d90647856cb610cc1714ba663fe10309bddfb',
      tier:'pilot',
      phase0_sha256:'38c25aceff9546782d2e618819ec5f5e7ad6952c26aff168a5788bf1d3457f4b' } },
  { type:'BASELINE_EVALUATED', capability_id:id, timestamp:ts,
    payload:{ determination:'baseline_lacked', n:400, fully_completed:0, correct_pass:0,
      wrong_pass:0, abstained:400,
      seed_hash:'ee01cc47afb39e779debd77ce493c5ed65d24031e30b4ee2b4e578d69accd711',
      system:'arena-cap14@1647fa78' } },
  { type:'CANDIDATE_EVALUATED', capability_id:id, timestamp:ts,
    payload:{ determination:'candidate_acquired', n:400, fully_completed:400,
      correct_pass:400, wrong_pass:0, abstained:0,
      seed_hash:'9c66d77a5d534652b5c7c09a2b764119e9c1d0ec76e5ac22d245472a80ecb43f',
      iteration1_fail:{ n:400, fully_completed:383, abstained:17, wrong_pass:0,
        determination:'inconclusive',
        cause:'prereg claim parse bound [-99,99] below attainable truth 162; candidate correctly abstained; sets burned; Amendment 1 widened claim range, new seeds, bars unchanged' },
      transfer:{ form:'T1', n:200, fully_completed:200, wrong_pass:0,
        seed_hash:'9c9a0e92b7b83e542efc5a75e0fd5e3770ca8ae4e5564a788e9c3f30a9cbee79',
        note:'floors possessed; wrong_pass component inconclusive at n=200, descriptive only' },
      retention_immediate:{ n:200, fully_completed:200, wrong_pass:0,
        seed_hash:'af80281b4370587710c3a47cee97d6550a0cc4dfd3cf44618ba7dab0b6b636be',
        note:'fresh set; 24h/7d/30d wall-clock pending, not faked' } } },
  { type:'CAPABILITY_OUTCOME_ASSIGNED', capability_id:id, timestamp:ts,
    payload:{ outcome:'acquisition', tier:'pilot',
      ceiling:'pilot tier, author-generated templates, bounded family; not general intelligence, not promotion-tier, no public claim' } },
];
for (const s of steps) { const r=ledger.append(s);
  if(!r.ok){ console.error('REJECTED',s.type,r.reason); process.exit(1); } }
const bad = ledger.append({ type:'PROMOTION_APPROVED', capability_id:id, timestamp:ts, payload:{} });
const budget = L.budgetCheck(
  { unique_tasks:2600, task_executions:2600, repeated_runs:0, checker_executions:2900,
    agent_model_executions:0, human_hours:2, set_production_audit_hours:1, calendar_days:31, spend_usd:0 },
  { unique_tasks:2400, task_executions:2400, repeated_runs:0, checker_executions:2448,
    agent_model_executions:0, human_hours:0.5, set_production_audit_hours:0.5, calendar_days:0, spend_usd:0 });
console.log(JSON.stringify({ record:id, events:ledger.events, audit:ledger.audit,
  negative_control_rejected:!bad.ok, state:ledger.state(id),
  chain:ledger.verifyChain(), budget }, null, 1));
