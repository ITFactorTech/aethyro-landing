// Build the pilot-tier Capability Ledger record for arena.cap1 from the
// already-executed evaluation counts (no task re-execution; repeated_runs=0).
// Prereg: prereg-2026-12-29-arena-first-capability.md. Local draft only.
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const L = require('../app/arena-ledger.js');
const ID = 'arena.cap1.two_step_percent';
const ledger = L.createLedger();
const ts = '2026-12-29T20:15:00-05:00';
const steps = [
  { type: 'CAPABILITY_CANDIDATE_RECORDED', capability_id: ID, timestamp: ts,
    payload: { family: ID, threshold_ref: 'prereg-2026-12-29-arena-first-capability#tcap',
      mechanism: 'app/arena-cap1.js@sha256:688f09ac19ea7026aeecf4e5505c89143e5d79df1b0c3b9b1df45249be95f07c',
      tier: 'pilot', phase0_sha256: '38c25aceff9546782d2e618819ec5f5e7ad6952c26aff168a5788bf1d3457f4b' } },
  { type: 'BASELINE_EVALUATED', capability_id: ID, timestamp: ts,
    payload: { determination: 'baseline_lacked', n: 400, fully_completed: 0,
      correct_pass: 0, wrong_pass: 0, abstained: 400,
      seed_hash: '7cc41de0a63066185c11cc52bfa3b16a898898159e8402da8b562ffcd49e2eb0',
      system: 'arena-core@edf254d' } },
  { type: 'CANDIDATE_EVALUATED', capability_id: ID, timestamp: ts,
    payload: { determination: 'candidate_acquired', n: 400, fully_completed: 400,
      correct_pass: 400, wrong_pass: 0, abstained: 0,
      seed_hash: 'bf3f95b4a63cac4874361f36ca64ba36ec9bbe24cc4420e30cb67720ab584054',
      transfer: { form: 'T1', n: 200, fully_completed: 200, wrong_pass: 0,
        seed_hash: '6ed050ee1a826e481a778f9ddbdf7d930cc733b608e48729765fe1ab6a350428',
        note: 'floors possessed; wrong_pass component inconclusive at n=200, descriptive only' },
      retention_immediate: { n: 200, fully_completed: 200, wrong_pass: 0,
        seed_hash: 'a78cffdcb8121c6e0dc9dab687ad0213b06c3413bae51ceacbca987c6b1e6cc8',
        note: 'fresh set; 24h/7d/30d wall-clock pending, not faked' } } },
  { type: 'CAPABILITY_OUTCOME_ASSIGNED', capability_id: ID, timestamp: ts,
    payload: { outcome: 'acquisition', tier: 'pilot',
      ceiling: 'pilot tier, author-generated templates, bounded family; not general intelligence, not promotion-tier, no public claim' } },
];
for (const s of steps) {
  const r = ledger.append(s);
  if (!r.ok) { console.error('REJECTED', s.type, r.reason); process.exit(1); }
}
// Negative control: promotion without Terry tap must be rejected + audit-streamed.
const bad = ledger.append({ type: 'PROMOTION_APPROVED', capability_id: ID, timestamp: ts, payload: {} });
const budget = L.budgetCheck(
  { unique_tasks: 1400, task_executions: 1400, repeated_runs: 0, checker_executions: 1400,
    agent_model_executions: 0, human_hours: 2, set_production_audit_hours: 1, calendar_days: 31, spend_usd: 0 },
  { unique_tasks: 1200, task_executions: 1200, repeated_runs: 0, checker_executions: 1213,
    agent_model_executions: 0, human_hours: 0.5, set_production_audit_hours: 0.5, calendar_days: 0, spend_usd: 0 });
console.log(JSON.stringify({ record: ID, events: ledger.events, audit: ledger.audit,
  negative_control_rejected: !bad.ok, state: ledger.state(ID),
  chain: ledger.verifyChain(), budget }, null, 1));
