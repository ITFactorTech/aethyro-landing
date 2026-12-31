// Aethyro Arena custody rehearsal (local draft, dummy seed, no secret).
// Prereg: prereg-2026-12-29-arena-custody-rehearsal-cap10-sequences.md Arm A.
// End-to-end rehearsal of promotion-tier custody mechanics (§19.2) with a
// PUBLIC dummy seed: commit -> commitment record -> sealed set hash ->
// scoring-lock record check -> reveal -> regenerate + audit -> burn.
// A rehearsal proves mechanics only. It is not custody, not secrecy, and
// does not upgrade any pilot record. The dummy seed is transient input;
// the emitted record never contains it, modelling the real protocol.
// Fail-closed via arena-custody (real SHA-256 or reject). live_write=false.
(function (root) {
  'use strict';
  var custody = null;
  try { if (typeof require !== 'undefined') custody = require('./arena-custody.js'); } catch (e) { custody = null; }
  if (!custody && root.ArenaCustody) custody = root.ArenaCustody;

  var CONTEXT = 'arena.custody-rehearsal:candidate';
  var N = 50;

  function sha256(str) {
    try {
      var c = (typeof require !== 'undefined') && require('crypto');
      if (c) return c.createHash('sha256').update(str, 'utf8').digest('hex');
    } catch (e) { /* fail-closed */ }
    return null;
  }
  // Deterministic dummy task generator: same seed => same set, so the
  // audit step can regenerate from the revealed seed and compare hashes.
  function generateDummySet(seed, n) {
    if (typeof seed !== 'string' || !seed || !Number.isInteger(n) || n < 1) return null;
    var tasks = [], counter = 0;
    function next() {
      var h = sha256('arena-custody-rehearsal-gen\0' + seed + '\0' + counter);
      if (!h) return null;
      counter++;
      return parseInt(h.slice(0, 8), 16) / 4294967296;
    }
    for (var k = 0; k < n; k++) {
      var a = 2 + Math.floor(next() * 48), b = 2 + Math.floor(next() * 48);
      var consistent = k % 2 === 0;
      var claim = consistent ? a + b : a + b + 1 + Math.floor(next() * 9);
      tasks.push({ text: a + ' + ' + b + ' = ' + claim, consistent: claim === a + b });
    }
    return tasks;
  }

  // Run the full rehearsal. fields: {prereg_hash, generator_hash,
  // candidate_hash, timestamp}. Returns a record object (no seed inside)
  // with every step's verdict, or null on any fail-closed condition.
  function runRehearsal(dummySeed, fields) {
    if (!custody || !fields) return null;
    var steps = {};
    // 1-2. Commit dummy seed + build commitment record (no seed inside).
    var commitment = custody.commitSeed(dummySeed, CONTEXT);
    if (!commitment) return null;
    var record = custody.buildCommitmentRecord({
      capability_id: 'arena.custody-rehearsal', arm: 'candidate',
      prereg_hash: fields.prereg_hash, generator_hash: fields.generator_hash,
      candidate_hash: fields.candidate_hash, seed_commitment: commitment,
      n: N, timestamp: fields.timestamp });
    if (!record) return null;
    steps.commitment_record_built = true;
    steps.record_contains_no_seed = JSON.stringify(record).indexOf(dummySeed) === -1;
    // 3. Generate + seal the dummy set by hash.
    var sealed = generateDummySet(dummySeed, N);
    if (!sealed) return null;
    var setHash = custody.hashTaskSet(sealed);
    if (!setHash) return null;
    steps.set_sealed = true;
    // 4. Scoring lock: scorer with only record + set hash verifies record.
    steps.scoring_lock_record_verifies = custody.verifyCommitmentRecord(record);
    steps.scoring_lock_tampered_record_rejected =
      !custody.verifyCommitmentRecord(Object.assign({}, record, { n: N + 1 }));
    // 5. Reveal: correct seed+context passes; wrong seed/context fail.
    steps.reveal_correct_passes = custody.verifyReveal(commitment, dummySeed, CONTEXT);
    steps.reveal_wrong_seed_rejected = !custody.verifyReveal(commitment, dummySeed + '-wrong', CONTEXT);
    steps.reveal_wrong_context_rejected =
      !custody.verifyReveal(commitment, dummySeed, 'arena.custody-rehearsal:baseline');
    // 6. Audit: regenerate from revealed seed; hash must match sealed.
    var regenerated = generateDummySet(dummySeed, N);
    steps.audit_regenerated_set_matches = custody.verifyTaskSet(setHash, regenerated);
    var tampered = regenerated.map(function (t, i) {
      return i === 0 ? { text: t.text, consistent: !t.consistent } : t; });
    steps.audit_tampered_label_rejected = !custody.verifyTaskSet(setHash, tampered);
    var reordered = regenerated.slice().reverse();
    steps.audit_reordered_set_rejected = !custody.verifyTaskSet(setHash, reordered);
    // 7. Burn: dummy set is spent by the rehearsal, never an eval set.
    var allPass = Object.keys(steps).every(function (k) { return steps[k] === true; });
    var out = {
      rehearsal: 'arena.custody-rehearsal', tier: 'rehearsal-only',
      dummy_seed_public: true, protects_nothing: true,
      context: CONTEXT, n: N, commitment_record: record,
      sealed_set_hash: setHash, steps: steps, all_steps_pass: allPass,
      set_burned: true, reusable_as_evaluation_set: false,
      ceiling: 'mechanics rehearsal with public dummy seed; not custody, ' +
        'not secrecy, not promotion-tier evidence, upgrades no pilot record',
      live_write: false };
    if (JSON.stringify(out).indexOf(dummySeed) !== -1) return null; // never emit seed
    return out;
  }

  var api = { CONTEXT: CONTEXT, N: N, generateDummySet: generateDummySet,
    runRehearsal: runRehearsal, live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaCustodyRehearsal = api;
})(typeof window !== 'undefined' ? window : globalThis);
