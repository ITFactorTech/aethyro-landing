import assert from 'node:assert';
import { runScoring, runRetention, CONTEXTS, CAPABILITY_ID } from '../../../../scripts/arena-promo1.mjs';
let pass = 0; const ok = (c, m) => { assert.ok(c, m); pass++; };
// Public dummy seed only — rehearsal sets are burned, never evidence.
const out = runScoring('public-dummy-seed-promo1-test');
ok(out.capability_id === CAPABILITY_ID, 'capability id');
ok(out.arms.baseline.counts.n === 400 && out.arms.baseline.counts.abstained === 400, 'baseline abstain-all dummy');
ok(out.arms.baseline.determination.baseline === 'baseline_lacked', 'baseline_lacked dummy');
ok(out.arms.candidate.counts.fully_completed === 400 && out.arms.candidate.counts.wrong_pass === 0, 'candidate 400/400 dummy');
ok(out.arms.candidate.determination.candidate === 'candidate_acquired', 'candidate_acquired dummy');
ok(out.arms.transfer.counts.fully_completed === 200, 'transfer 200/200 dummy');
ok(out.arms.retention_immediate.counts.fully_completed === 200, 'retention immediate 200/200 dummy');
ok(/^[0-9a-f]{64}$/.test(out.arms.candidate.set_hash), 'set hash present');
ok(JSON.stringify(out).indexOf('public-dummy-seed') === -1, 'output contains no seed');
const ret = runRetention('public-dummy-seed-promo1-test', 'retention-24h');
ok(ret.arms['retention-24h'].counts.n === 200, 'retention arm n=200');
ok(CONTEXTS.scoring !== CONTEXTS['retention-24h'], 'contexts distinct per session');
console.log(`arena-promo1: ${pass} PASS`);
