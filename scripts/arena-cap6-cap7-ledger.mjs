// Build pilot-tier Capability Ledger records for arena.cap6/cap7 from
// already-executed evaluation counts (no task re-execution).
// Preregs: prereg-2026-12-29-arena-cap6-ratio-proportion.md /
// -cap7-geometry.md (cap7 includes post-arm generator defect disclosure).
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const L = require('../app/arena-ledger.js');
const ts = '2026-12-29T20:23:00-05:00';
const CAPS = {
  cap6: { id:'arena.cap6.ratio_proportion',
    prereg:'prereg-2026-12-29-arena-cap6-ratio-proportion#tcap',
    mechanism:'app/arena-cap6.js@sha256:55fea16b4c8103fd6aa26f590f9df7484f8c386de595269036148af66c825e8f',
    baseline_seed:'aafeabed76708250bc6840d245945a72b5a61a8b6291567d863ad4eaced52aff',
    candidate_seed:'2a86e7cd73ee016201bef1ff40342d20094de442d9f8b7888646a4f4f217ef03',
    transfer_seed:'a558978d1ecf1524ebb3b8623b6a49de1c6d3155e4f3dabb2081475e4a9e40eb',
    retention_seed:'5b018b50bdde08651a9a86d2b21ebdeb3edecdcca96dc07abf4905ac117b1835',
    system:'arena-cap5@89667db6', checker:1219, unique:1200, ceilings:1400,
    cand:{ fully_completed:400, correct_pass:400, wrong_pass:0, abstained:0 },
    transfer_n:200, transfer_done:200, retention_done:200, extra:{} },
  cap7: { id:'arena.cap7.geometry',
    prereg:'prereg-2026-12-29-arena-cap7-geometry#tcap',
    mechanism:'app/arena-cap7.js@sha256:c9058f05bf956f4a26a4f977a9057b4010fe3016ad98d18b3fbdfba833a8e0e4',
    baseline_seed:'5778ed4ed94267c0665599c9c736d32ae9a2791e9c861d876940992ec9d428a8',
    candidate_seed:'a1e473b73f913cd26fd6f8d99f259d87f5b8ac6bf3c9022f089eacf97dcc542b',
    transfer_seed:'8b1c206e6edc0748bf03239bdedb16759b49ec6992ea148a4063ac4b68b94d29',
    retention_seed:'c5bab9cd17b27e0e6ed3d9c1fabd4b44bf910a30da0b3e89dfa8219524113f23',
    system:'arena-cap6@55fea16b', checker:1219, unique:1200, ceilings:1400,
    cand:{ fully_completed:398, correct_pass:398, wrong_pass:0, abstained:2 },
    transfer_n:200, transfer_done:199, retention_done:197,
    extra:{ generator_defect:{ cause:'hypotenuse leg-difference trap below claimed scope floor c>=5; candidate correctly abstained; gate still passed, no rerun, sets spent; future-set trap clamp amended in prereg' } } },
};
const cap = process.argv[2]; const c = CAPS[cap];
if (!c) { console.error('usage: cap6|cap7'); process.exit(1); }
const ledger = L.createLedger();
const steps = [
  { type:'CAPABILITY_CANDIDATE_RECORDED', capability_id:c.id, timestamp:ts,
    payload:{ family:c.id, threshold_ref:c.prereg, mechanism:c.mechanism, tier:'pilot',
      phase0_sha256:'38c25aceff9546782d2e618819ec5f5e7ad6952c26aff168a5788bf1d3457f4b' } },
  { type:'BASELINE_EVALUATED', capability_id:c.id, timestamp:ts,
    payload:{ determination:'baseline_lacked', n:400, fully_completed:0, correct_pass:0,
      wrong_pass:0, abstained:400, seed_hash:c.baseline_seed, system:c.system } },
  { type:'CANDIDATE_EVALUATED', capability_id:c.id, timestamp:ts,
    payload:{ determination:'candidate_acquired', n:400, ...c.cand,
      seed_hash:c.candidate_seed, ...c.extra,
      transfer:{ form:'T1', n:c.transfer_n, fully_completed:c.transfer_done, wrong_pass:0, seed_hash:c.transfer_seed,
        note:'floors possessed; wrong_pass component inconclusive at n=200, descriptive only' },
      retention_immediate:{ n:200, fully_completed:c.retention_done, wrong_pass:0, seed_hash:c.retention_seed,
        note:'fresh set; 24h/7d/30d wall-clock pending, not faked' } } },
  { type:'CAPABILITY_OUTCOME_ASSIGNED', capability_id:c.id, timestamp:ts,
    payload:{ outcome:'acquisition', tier:'pilot',
      ceiling:'pilot tier, author-generated templates, bounded family; not general intelligence, not promotion-tier, no public claim' } },
];
for (const s of steps) { const r=ledger.append(s);
  if(!r.ok){ console.error('REJECTED',s.type,r.reason); process.exit(1); } }
const bad = ledger.append({ type:'PROMOTION_APPROVED', capability_id:c.id, timestamp:ts, payload:{} });
const budget = L.budgetCheck(
  { unique_tasks:c.ceilings, task_executions:c.ceilings, repeated_runs:0, checker_executions:c.ceilings,
    agent_model_executions:0, human_hours:2, set_production_audit_hours:1, calendar_days:31, spend_usd:0 },
  { unique_tasks:c.unique, task_executions:c.unique, repeated_runs:0, checker_executions:c.checker,
    agent_model_executions:0, human_hours:0.5, set_production_audit_hours:0.5, calendar_days:0, spend_usd:0 });
console.log(JSON.stringify({ record:c.id, events:ledger.events, audit:ledger.audit,
  negative_control_rejected:!bad.ok, state:ledger.state(c.id),
  chain:ledger.verifyChain(), budget }, null, 1));
