import { createRequire } from 'node:module';
import assert from 'node:assert';
const require = createRequire(import.meta.url);
const L = require('../../../../app/arena-ledger.js');
let pass = 0; const ok = (c, m) => { assert.ok(c, m); pass++; };

const TCAP = [
  { name: 'fully_completed', kind: 'floor', threshold: 0.7 },
  { name: 'correct_pass', kind: 'floor', threshold: 0.7 },
  { name: 'completion', kind: 'floor', threshold: 0.8 },
  { name: 'wrong_pass', kind: 'ceiling', threshold: 0.02 },
  { name: 'abstention', kind: 'ceiling', threshold: 0.3 },
  { name: 'coverage', kind: 'floor', threshold: 0.7 },
];
// G4 abstain-all fails floors despite wrong-PASS 0
let d = L.determine(TCAP, L.metrics({ n: 200, abstained: 200 }));
ok(d.candidate === 'candidate_not_acquired' && d.anyFail, 'abstain-all must fail');
// G5 one failed component (wrong_pass) fails acquisition, no averaging
d = L.determine(TCAP, L.metrics({ n: 200, fully_completed: 190, correct_pass: 190, completed: 195, wrong_pass: 20, abstained: 5 }));
ok(d.candidate === 'candidate_not_acquired', 'wrong-pass ceiling failure must fail');
// baseline lacked / possessed / inconclusive (G3)
ok(L.determine(TCAP, L.metrics({ n: 200, fully_completed: 40, correct_pass: 40, completed: 60, abstained: 140 })).baseline === 'baseline_lacked');
ok(L.determine(TCAP, L.metrics({ n: 400, fully_completed: 380, correct_pass: 380, completed: 395, abstained: 5 })).baseline === 'baseline_possessed');
ok(L.determine(TCAP, L.metrics({ n: 20, fully_completed: 14, correct_pass: 14, completed: 17, abstained: 3 })).baseline === 'inconclusive', 'CI straddle = inconclusive');
// G6 budget non-fungible
ok(L.budgetCheck({ unique_tasks: 100, human_hours: 10 }, { unique_tasks: 50, human_hours: 11 }).ok === false);
ok(L.budgetCheck({ unique_tasks: 100 }, { unique_tasks: 100, spend_usd: 0 }).ok === true);
ok(L.budgetCheck({}, { bogus_unit: 1 }).ok === false);

// G1 legal lifecycle
const led = L.createLedger(); const id = 'CAP-0001';
const ev = (type, payload) => led.append({ type, capability_id: id, payload, timestamp: '2026-12-29T20:12:00-05:00' });
ok(ev('CAPABILITY_CANDIDATE_RECORDED', { family: 'arith-claims', threshold_ref: 'tcap-v1', mechanism: 'deterministic-checker' }).ok);
ok(ev('BASELINE_EVALUATED', { determination: 'baseline_lacked' }).ok);
ok(ev('CANDIDATE_EVALUATED', { determination: 'candidate_acquired' }).ok);
ok(ev('CAPABILITY_OUTCOME_ASSIGNED', { outcome: 'acquisition' }).ok);
ok(ev('PROMOTION_APPROVED', { terry_approval_ref: 'tap-1' }).ok);
ok(ev('SHADOW_STARTED', {}).ok); ok(ev('CANARY_STARTED', {}).ok);
ok(ev('LIVE_PROMOTION_APPROVED', { terry_approval_ref: 'tap-2' }).ok);
ok(ev('RETENTION_CHECKPOINT_PASSED', { horizon: '24h', fresh_set: true, evaluation_valid: true }).ok);
let s = led.state(id);
ok(s.capability_outcome === 'acquisition' && s.retention_status === 'retained_24h' && s.promotion_state === 'live');
ok(led.verifyChain().ok && led.events[0].hash_alg === 'sha256');
// G7 tamper detected
led.events[1].payload.determination = 'baseline_possessed';
ok(led.verifyChain().ok === false, 'tamper must break chain');
led.events[1].payload.determination = 'baseline_lacked';
ok(led.verifyChain().ok);

// G2 illegal transitions: rejected, audited, projection unchanged
const l2 = L.createLedger(); const id2 = 'CAP-0002';
const ev2 = (type, payload) => l2.append({ type, capability_id: id2, payload });
ev2('CAPABILITY_CANDIDATE_RECORDED', { family: 'f', threshold_ref: 't', mechanism: 'm' });
ev2('BASELINE_EVALUATED', { determination: 'inconclusive' });
ok(ev2('BASELINE_DETERMINATION_INCONCLUSIVE', {}).ok);
ev2('CANDIDATE_EVALUATED', { determination: 'candidate_acquired' });
let before = JSON.stringify(l2.state(id2));
ok(ev2('CAPABILITY_OUTCOME_ASSIGNED', { outcome: 'acquisition' }).ok === false, 'inconclusive blocks acquisition');
ok(ev2('CANARY_STARTED', {}).ok === false);
ok(ev2('LIVE_PROMOTION_APPROVED', {}).ok === false);
ok(ev2('RETENTION_CHECKPOINT_PASSED', { horizon: '24h', fresh_set: false, evaluation_valid: true }).ok === false);
ok(ev2('ROLLBACK_EXECUTED', {}).ok === false);
ok(JSON.stringify(l2.state(id2)) === before, 'projection unchanged by invalid events');
ok(l2.audit.length === 5 && l2.audit.every(a => a.rejected && a.reason), 'invalid events audit-streamed');
// improvement (not acquisition) still recordable after inconclusive
ok(ev2('CAPABILITY_OUTCOME_ASSIGNED', { outcome: 'improvement' }).ok);
ok(ev2('PROMOTION_APPROVED', {}).ok === false, 'promotion needs Terry ref');
console.log(`arena-ledger ${pass}/${pass} PASS`);
