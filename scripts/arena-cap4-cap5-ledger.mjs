// Build pilot-tier Capability Ledger records for arena.cap4/cap5 from
// already-executed evaluation counts (no task re-execution).
// Preregs: prereg-2026-12-29-arena-cap4-unit-conversion.md /
// -cap5-linear-equation.md (cap5 includes FAIL iteration 1 + amendment).
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const L = require('../app/arena-ledger.js');
const ts = '2026-12-29T20:25:00-05:00';
const CAPS = {
  cap4: { id:'arena.cap4.unit_conversion',
    prereg:'prereg-2026-12-29-arena-cap4-unit-conversion#tcap',
    mechanism:'app/arena-cap4.js@sha256:657c404fb1affea5c1140ae11c9c6dc899ad61e5ed260318c7e3a556086672e2',
    baseline_seed:'5a5b5e3a685cdc9330b02a1c23d57df005b3345a134ad119232c345ff5f71929',
    candidate_seed:'8f43a159d072fcd8d3aa6f64781f0f858a8701e6cbb180a77e8154e87fcfea04',
    transfer_seed:'f25cac90a529570d1a306a92e41879250d92e0d89c6da70452ba7e68726021eb',
    retention_seed:'b12775d63f084ff55bed92233e154e51ad83b2e314f4cc6988361a53c2e565d5',
    system:'arena-cap3@b8911b1', checker:1218, unique:1200, ceilings:1400, extra:{} },
  cap5: { id:'arena.cap5.linear_equation',
    prereg:'prereg-2026-12-29-arena-cap5-linear-equation#tcap',
    mechanism:'app/arena-cap5.js@sha256:89667db6c0ae32259528f544ad9dec888516e3d388fcb882f97c879d0e530284',
    baseline_seed:'e14bb97668b888d419c54e5c0ade181a2ad88bb5acb35b472b246cc0a32f825a',
    candidate_seed:'27825faaa8882c2f8c55074d812210ce38c764aaaaa4d242402ce0879babc0da',
    transfer_seed:'4eae05ff2166d35e1a23f303d4043a7dc8412ac4b4a9b5c7a0517ba0e197fd80',
    retention_seed:'34b419f43f1831737a5393f310b5567668917c0c2ebadfe6bb65a3c355cfb47e',
    system:'arena-cap4@657c404f', checker:2018, unique:2000, ceilings:2200,
    extra:{ iteration1_fail:{ n:400, fully_completed:387, abstained:13, wrong_pass:0,
      determination:'inconclusive', cause:'generator trap out of scope; set burned; see prereg amendment' } } },
};
const cap = process.argv[2]; const c = CAPS[cap];
if (!c) { console.error('usage: cap4|cap5'); process.exit(1); }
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
      wrong_pass:0, abstained:0, seed_hash:c.candidate_seed, ...c.extra,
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
  { unique_tasks:c.ceilings, task_executions:c.ceilings, repeated_runs:0, checker_executions:c.ceilings,
    agent_model_executions:0, human_hours:2, set_production_audit_hours:1, calendar_days:31, spend_usd:0 },
  { unique_tasks:c.unique, task_executions:c.unique, repeated_runs:0, checker_executions:c.checker,
    agent_model_executions:0, human_hours:0.5, set_production_audit_hours:0.5, calendar_days:0, spend_usd:0 });
console.log(JSON.stringify({ record:c.id, events:ledger.events, audit:ledger.audit,
  negative_control_rejected:!bad.ok, state:ledger.state(c.id),
  chain:ledger.verifyChain(), budget }, null, 1));
