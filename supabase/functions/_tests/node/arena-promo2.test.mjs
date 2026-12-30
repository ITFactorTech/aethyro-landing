import assert from 'node:assert';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { runScoring, runRetention, genPromo2, CONTEXTS, CAPABILITY_ID } from '../../../../scripts/arena-promo2.mjs';
const require = createRequire(import.meta.url);
const custody = require('../../../../app/arena-custody.js');
let pass = 0; const ok = (c, m) => { assert.ok(c, m); pass++; };
// Public dummy seed only — rehearsal sets are burned, never evidence.
const DUMMY = 'public-dummy-seed-promo2-test';
const out = runScoring(DUMMY);
ok(out.capability_id === CAPABILITY_ID, 'capability id');
ok(out.arms.baseline.counts.n === 400 && out.arms.baseline.counts.abstained === 400, 'baseline abstain-all dummy');
ok(out.arms.baseline.determination.baseline === 'baseline_lacked', 'baseline_lacked dummy');
ok(out.arms.candidate.counts.fully_completed === 400 && out.arms.candidate.counts.wrong_pass === 0, 'candidate 400/400 dummy');
ok(out.arms.candidate.determination.candidate === 'candidate_acquired', 'candidate_acquired dummy');
ok(out.arms.transfer.counts.fully_completed === 200, 'transfer 200/200 dummy');
ok(out.arms.retention_immediate.counts.fully_completed === 200, 'retention immediate 200/200 dummy');
ok(/^[0-9a-f]{64}$/.test(out.arms.candidate.set_hash), 'set hash present');
ok(JSON.stringify(out).indexOf(DUMMY) === -1, 'output contains no seed');
const ret = runRetention(DUMMY, 'retention-24h');
ok(ret.arms['retention-24h'].counts.n === 200, 'retention arm n=200');
ok(CONTEXTS.scoring !== CONTEXTS['retention-24h'], 'contexts distinct per session');
// Generator structure: exactly 3 conjuncts, half consistent, deterministic.
const tasks = genPromo2(DUMMY + ':structure', 100, 'T0');
ok(tasks.every(t => t.text.split(' AND ').length === 3), 'exactly 3 conjuncts');
ok(tasks.filter(t => t.consistent).length === 50, 'half consistent');
ok(JSON.stringify(genPromo2(DUMMY + ':structure', 100, 'T0')) === JSON.stringify(tasks), 'deterministic regeneration');
// CLI entry guard (Windows-safe pathToFileURL form): dummy-seed scoring
// via the real CLI must run and verify reveal; wrong commitment rejects.
const script = fileURLToPath(new URL('../../../../scripts/arena-promo2.mjs', import.meta.url));
const commitment = custody.commitSeed(DUMMY, CONTEXTS.scoring);
const cliOut = JSON.parse(execFileSync(process.execPath, [script, 'scoring', commitment],
  { env: { ...process.env, ARENA_PROMO2_SEED: DUMMY }, encoding: 'utf8' }));
ok(cliOut.reveal_verified === true && cliOut.arms.candidate.counts.fully_completed === 400, 'CLI dummy scoring runs');
let rejected = false;
try {
  execFileSync(process.execPath, [script, 'scoring', '0'.repeat(64)],
    { env: { ...process.env, ARENA_PROMO2_SEED: DUMMY }, encoding: 'utf8', stdio: 'pipe' });
} catch (e) { rejected = /REJECTED/.test(String(e.stderr)); }
ok(rejected, 'CLI wrong commitment fails closed');
console.log(`arena-promo2: ${pass} PASS`);
