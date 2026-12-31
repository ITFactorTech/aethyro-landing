// Ledger record arena.cap29.algorithms_complexity from executed counts.
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const L = require('../app/arena-ledger.js');
const ts = '2026-12-29T21:07:00-05:00';
const id = 'arena.cap29.algorithms_complexity';
const ledger = L.createLedger();
const steps = [
  { type:'CAPABILITY_CANDIDATE_RECORDED', capability_id:id, timestamp:ts,
    payload:{ family:id, threshold_ref:'prereg-2026-12-29-arena-cap29-algorithms-complexity-proof-cards#tcap',
      mechanism:'app/arena-cap29.js@sha256:416b3efa1d62790a1b4c2173c257b5c6bc67cb1bd7100a8ed9e18b1b2c0631fb',
      tier:'pilot', phase0_sha256:'38c25aceff9546782d2e618819ec5f5e7ad6952c26aff168a5788bf1d3457f4b' } },
  { type:'BASELINE_EVALUATED', capability_id:id, timestamp:ts,
    payload:{ determination:'baseline_lacked', n:400, fully_completed:0, correct_pass:0,
      wrong_pass:0, abstained:400,
      seed_hash:'1f68169a636983addbc21aa964c662f3af2340fa46dfe2d53b43ff061b28d7cc',
      system:'arena-cap28@f2e7a8a5' } },
  { type:'CANDIDATE_EVALUATED', capability_id:id, timestamp:ts,
    payload:{ determination:'candidate_acquired', n:400, fully_completed:394,
      correct_pass:394, wrong_pass:0, abstained:6,
      seed_hash:'c7a4173e5d983ce153950ad396625b74b9fd2df140b6805d7b0a8dafa5e4655c',
      generator_defect:'6 master tasks claimed Theta classes outside preregistered set (n^3 log n, n^4 via log2(16)=4 pair); candidate correctly abstained; gates still possessed, result stands as earned, no rerun, sets spent',
      transfer:{ form:'T1', n:200, fully_completed:194, wrong_pass:0, abstained:6,
        seed_hash:'67f07caac06a3214c7209dd8515e501309247d29e807dc7ab8a73817362744a0',
        note:'fully_completed/correct_pass floors possessed; completion/coverage/abstention inconclusive at 194/200 (same generator defect), wrong_pass descriptive n=200; descriptive only, not laundered' },
      retention_immediate:{ n:200, fully_completed:197, wrong_pass:0, abstained:3,
        seed_hash:'15b6176b2e34e79d98562a9c1803c80b41997a51cd1e25a147eeec8a11c209ab',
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
  { unique_tasks:1200, task_executions:1200, repeated_runs:0, checker_executions:1230,
    agent_model_executions:0, human_hours:0.5, set_production_audit_hours:0.5, calendar_days:0, spend_usd:0 });
console.log(JSON.stringify({ record:id, events:ledger.events, audit:ledger.audit,
  negative_control_rejected:!bad.ok, state:ledger.state(id),
  chain:ledger.verifyChain(), budget }, null, 1));
