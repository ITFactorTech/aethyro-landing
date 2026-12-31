// Build pilot-tier Capability Ledger records for arena.cap2/cap3 from
// already-executed evaluation counts (no task re-execution; repeated_runs=0).
// Preregs: prereg-2026-12-29-arena-cap2-fractions.md / -cap3-exponentiation.md
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const L = require('../app/arena-ledger.js');
const ts = '2026-12-29T20:17:00-05:00';
const CAPS = {
  cap2: { id:'arena.cap2.fraction_arithmetic',
    prereg:'prereg-2026-12-29-arena-cap2-fractions#tcap',
    mechanism:'app/arena-cap2.js@sha256:0b7d3fc3b83962d4bf880ebe0a7095b1bbe16b40a3cd3cbb894c95c29c1aef4c',
    baseline_seed:'c81174d2f7b23599c9f0562dac37a4361821bf1482938599f4baabbc82427c44',
    candidate_seed:'281511418508763ccc9206c1c07df5b5e5f2205289f3a3116f107e7575d92095',
    transfer_seed:'1aefa05a6afd28ae2694bed5b1fc57b109c3a578414192aa33a640d923718366',
    retention_seed:'7ea2abc3714cd1867226108f8526a868f11525f75d77fcf00f4736495e646e8d',
    system:'arena-cap1@c3d023e', checker:1216 },
  cap3: { id:'arena.cap3.exponentiation',
    prereg:'prereg-2026-12-29-arena-cap3-exponentiation#tcap',
    mechanism:'app/arena-cap3.js@sha256:d17b8bfd10052513bee772c4e80b0d629cfc8213a20650fe5a254b0f00c6b56c',
    baseline_seed:'5898456ee6eb0312981516fc32659dd3d441cfc3ffe01c12fd7ce23b5fc5fc87',
    candidate_seed:'7623b239be7e77a14ca223bd13232004a3669b6c5f96e9989be41cda9a0aef93',
    transfer_seed:'2fbb221079a0e2428d6da263d283535c546a47b42b5358db6a9b9f3d5f065e9f',
    retention_seed:'be751d411d3489902ad63a532071e2c080300aebc4da834a2e81ae024042276c',
    system:'arena-cap1@c3d023e (prereg amendment; cap2 composition via regression)', checker:1216 },
};
const cap = process.argv[2]; const c = CAPS[cap];
if (!c) { console.error('usage: cap2|cap3'); process.exit(1); }
const ledger = L.createLedger();
const steps = [
  { type:'CAPABILITY_CANDIDATE_RECORDED', capability_id:c.id, timestamp:ts,
    payload:{ family:c.id, threshold_ref:c.prereg, mechanism:c.mechanism, tier:'pilot',
      phase0_sha256:'38c25aceff9546782d2e618819ec5f5e7ad6952c26aff168a5788bf1d3457f4b' } },
  { type:'BASELINE_EVALUATED', capability_id:c.id, timestamp:ts,
    payload:{ determination:'baseline_lacked', n:400, fully_completed:0, correct_pass:0,
      wrong_pass:0, abstained:400, seed_hash:c.baseline_seed, system:c.system } },
  { type:'CANDIDATE_EVALUATED', capability_id:c.id, timestamp:ts,
    payload:{ determination:'candidate_acquired', n:400, fully_completed:400, correct_pass:400,
      wrong_pass:0, abstained:0, seed_hash:c.candidate_seed,
      transfer:{ form:'T1', n:200, fully_completed:200, wrong_pass:0, seed_hash:c.transfer_seed,
        note:'floors possessed; wrong_pass component inconclusive at n=200, descriptive only' },
      retention_immediate:{ n:200, fully_completed:200, wrong_pass:0, seed_hash:c.retention_seed,
        note:'fresh set; 24h/7d/30d wall-clock pending, not faked' } } },
  { type:'CAPABILITY_OUTCOME_ASSIGNED', capability_id:c.id, timestamp:ts,
    payload:{ outcome:'acquisition', tier:'pilot',
      ceiling:'pilot tier, author-generated templates, bounded family; not general intelligence, not promotion-tier, no public claim' } },
];
for (const s of steps) { const r=ledger.append(s);
  if(!r.ok){ console.error('REJECTED',s.type,r.reason); process.exit(1); } }
const bad = ledger.append({ type:'PROMOTION_APPROVED', capability_id:c.id, timestamp:ts, payload:{} });
const budget = L.budgetCheck(
  { unique_tasks:1400, task_executions:1400, repeated_runs:0, checker_executions:1400,
    agent_model_executions:0, human_hours:2, set_production_audit_hours:1, calendar_days:31, spend_usd:0 },
  { unique_tasks:1200, task_executions:1200, repeated_runs:0, checker_executions:c.checker,
    agent_model_executions:0, human_hours:0.5, set_production_audit_hours:0.5, calendar_days:0, spend_usd:0 });
console.log(JSON.stringify({ record:c.id, events:ledger.events, audit:ledger.audit,
  negative_control_rejected:!bad.ok, state:ledger.state(c.id),
  chain:ledger.verifyChain(), budget }, null, 1));
