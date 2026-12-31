import { createRequire } from 'node:module';
import assert from 'node:assert';
const require = createRequire(import.meta.url);
const rehearsal = require('../../../../app/arena-custody-rehearsal.js');
let pass = 0; const ok = (c, m) => { assert.ok(c, m); pass++; };
// Public dummy seed only — rehearsal, not custody.
const seed = 'dummy-public-rehearsal-seed-not-a-secret';
const h = 'a'.repeat(64);
const out = rehearsal.runRehearsal(seed, { prereg_hash: h, generator_hash: 'b'.repeat(64),
  candidate_hash: 'c'.repeat(64), timestamp: '2026-12-29T20:28:00-05:00' });
ok(out && out.all_steps_pass === true, 'all rehearsal steps pass');
ok(out.steps.reveal_correct_passes === true, 'correct reveal passes');
ok(out.steps.reveal_wrong_seed_rejected === true, 'wrong seed rejected');
ok(out.steps.reveal_wrong_context_rejected === true, 'wrong context rejected');
ok(out.steps.audit_regenerated_set_matches === true, 'regenerated set matches sealed hash');
ok(out.steps.audit_tampered_label_rejected === true, 'tampered label rejected');
ok(out.steps.audit_reordered_set_rejected === true, 'reordered set rejected');
ok(out.steps.scoring_lock_tampered_record_rejected === true, 'tampered record rejected');
ok(JSON.stringify(out).indexOf(seed) === -1, 'record contains no seed');
ok(out.set_burned === true && out.reusable_as_evaluation_set === false, 'dummy set burned');
ok(out.dummy_seed_public === true && out.protects_nothing === true, 'dummy disclosed');
ok(rehearsal.generateDummySet(seed, 50).length === 50, 'dummy set n=50');
ok(JSON.stringify(rehearsal.generateDummySet(seed, 50)) ===
   JSON.stringify(rehearsal.generateDummySet(seed, 50)), 'generator deterministic');
ok(rehearsal.runRehearsal('', { prereg_hash: h, generator_hash: h,
  candidate_hash: h, timestamp: 't' }) === null, 'empty seed fail-closed');
ok(rehearsal.live_write === false, 'live_write false');
console.log(`arena-custody-rehearsal ${pass}/${pass} PASS`);
