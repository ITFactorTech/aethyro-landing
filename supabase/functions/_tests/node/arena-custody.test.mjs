import { createRequire } from 'node:module';
import assert from 'node:assert';
const require = createRequire(import.meta.url);
const custody = require('../../../../app/arena-custody.js');
let pass = 0; const ok = (c, m) => { assert.ok(c, m); pass++; };
// Public dummy vectors only — no real secret.
const seed = 'dummy-public-test-seed-not-a-secret';
const ctx = 'arena.capX.example:candidate';
const commitment = custody.commitSeed(seed, ctx);
ok(/^[0-9a-f]{64}$/.test(commitment), 'commitment is sha256 hex');
ok(custody.verifyReveal(commitment, seed, ctx) === true, 'correct reveal passes');
ok(custody.verifyReveal(commitment, 'wrong-seed', ctx) === false, 'wrong seed rejected');
ok(custody.verifyReveal(commitment, seed, 'arena.capX.example:baseline') === false, 'wrong context rejected (no replay across arms)');
ok(custody.verifyReveal('not-hex', seed, ctx) === false, 'malformed commitment rejected');
ok(custody.verifyReveal(commitment.toUpperCase(), seed, ctx) === false, 'uppercase commitment rejected');
ok(custody.verifyReveal(null, seed, ctx) === false, 'null commitment rejected');
ok(custody.commitSeed('', ctx) === null, 'empty seed fail-closed');
ok(custody.commitSeed(seed, '') === null, 'empty context fail-closed');
ok(custody.commitSeed(seed, ctx) === commitment, 'commitment deterministic');
ok(commitment.indexOf(seed) === -1, 'commitment contains no seed');
const tasks = [{ text: 'a', consistent: true }, { text: 'b', consistent: false }];
const setHash = custody.hashTaskSet(tasks);
ok(custody.verifyTaskSet(setHash, tasks) === true, 'task set verifies');
ok(custody.verifyTaskSet(setHash, [tasks[1], tasks[0]]) === false, 'reordered set rejected');
ok(custody.verifyTaskSet(setHash, [{ text: 'a', consistent: true }, { text: 'b', consistent: true }]) === false, 'tampered label rejected');
ok(custody.hashTaskSet('nope') === null, 'non-array set fail-closed');
const h = 'a'.repeat(64);
const record = custody.buildCommitmentRecord({ capability_id: 'arena.capX.example',
  arm: 'candidate', prereg_hash: h, generator_hash: 'b'.repeat(64),
  candidate_hash: 'c'.repeat(64), seed_commitment: commitment, n: 400,
  timestamp: '2026-12-29T20:24:00-05:00' });
ok(record && /^[0-9a-f]{64}$/.test(record.record_hash), 'record built with hash');
ok(custody.verifyCommitmentRecord(record) === true, 'record verifies');
ok(custody.verifyCommitmentRecord({ ...record, n: 401 }) === false, 'tampered n rejected');
ok(custody.verifyCommitmentRecord({ ...record, candidate_hash: 'd'.repeat(64) }) === false, 'tampered candidate hash rejected');
ok(custody.buildCommitmentRecord({ capability_id: 'x' }) === null, 'incomplete record fail-closed');
ok(JSON.stringify(record).indexOf(seed) === -1, 'record contains no seed');
ok(custody.live_write === false, 'live_write false');
console.log(`arena-custody ${pass}/${pass} PASS`);
