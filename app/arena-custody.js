// Aethyro Arena custody tooling prep (local draft, no secret, no live write).
// Prereg: prereg-2026-12-29-arena-cap8-probability.md Arm A.
// Seed-commit / reveal verifier + canonical task-set hash + commitment
// record, per frozen Phase 0 §19.2. Hashes prove integrity, NOT secrecy or
// role separation: this tooling does not choose a custody option and does
// not upgrade any pilot record. The seed is transient input only — never
// stored, logged, or returned. Fail-closed: without real SHA-256 (Node
// crypto) every operation rejects; no weak-hash fallback for custody.
(function (root) {
  'use strict';
  var VERSION = 1;
  var PREFIX = 'aethyro-arena-custody-v1';
  var HEX64 = /^[0-9a-f]{64}$/;

  function sha256(str) {
    try {
      var c = (typeof require !== 'undefined') && require('crypto');
      if (c) return c.createHash('sha256').update(str, 'utf8').digest('hex');
    } catch (e) { /* fall through to fail-closed */ }
    return null;
  }
  function canonical(v) {
    if (v === null || typeof v !== 'object') return JSON.stringify(v);
    if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
    return '{' + Object.keys(v).sort().map(function (k) {
      return JSON.stringify(k) + ':' + canonical(v[k]);
    }).join(',') + '}';
  }
  function validContext(ctx) {
    return typeof ctx === 'string' && ctx.length >= 1 && ctx.length <= 256 &&
      ctx.indexOf('\0') === -1;
  }
  // Commitment binds seed to one context (e.g. capability id + arm), so a
  // reveal for one set cannot be replayed as another set's commitment.
  function commitSeed(seed, context) {
    if (typeof seed !== 'string' || seed.length < 1 || !validContext(context)) return null;
    return sha256(PREFIX + '\0seed\0' + context + '\0' + seed);
  }
  function verifyReveal(commitment, seed, context) {
    if (typeof commitment !== 'string' || !HEX64.test(commitment)) return false;
    var actual = commitSeed(seed, context);
    if (!actual) return false;
    // Constant-time compare where available.
    try {
      var c = require('crypto');
      return c.timingSafeEqual(Buffer.from(commitment, 'hex'), Buffer.from(actual, 'hex'));
    } catch (e) { return commitment === actual; }
  }
  // Canonical hash of a task set: array of task objects/strings, order
  // significant (generation order is part of the sealed set identity).
  function hashTaskSet(tasks) {
    if (!Array.isArray(tasks)) return null;
    return sha256(PREFIX + '\0taskset\0' + canonical(tasks));
  }
  function verifyTaskSet(setHash, tasks) {
    if (typeof setHash !== 'string' || !HEX64.test(setHash)) return false;
    var actual = hashTaskSet(tasks);
    return !!actual && actual === setHash;
  }
  // Commitment record published before scoring lock: binds prereg,
  // generator, candidate, seed commitment, and n. Contains no seed and no
  // task contents. record_hash makes any field tamper evident.
  var RECORD_FIELDS = ['capability_id', 'arm', 'prereg_hash', 'generator_hash',
    'candidate_hash', 'seed_commitment', 'n', 'timestamp'];
  function buildCommitmentRecord(fields) {
    if (!fields || typeof fields !== 'object') return null;
    var body = { version: VERSION };
    for (var i = 0; i < RECORD_FIELDS.length; i++) {
      var k = RECORD_FIELDS[i];
      if (fields[k] === undefined || fields[k] === null || fields[k] === '') return null;
      body[k] = fields[k];
    }
    if (!HEX64.test(body.prereg_hash) || !HEX64.test(body.generator_hash) ||
        !HEX64.test(body.candidate_hash) || !HEX64.test(body.seed_commitment)) return null;
    if (!Number.isInteger(body.n) || body.n < 1) return null;
    var h = sha256(PREFIX + '\0record\0' + canonical(body));
    if (!h) return null;
    body.record_hash = h;
    return body;
  }
  function verifyCommitmentRecord(record) {
    if (!record || typeof record !== 'object' ||
        typeof record.record_hash !== 'string' || !HEX64.test(record.record_hash)) return false;
    var fields = {};
    for (var i = 0; i < RECORD_FIELDS.length; i++) fields[RECORD_FIELDS[i]] = record[RECORD_FIELDS[i]];
    var rebuilt = buildCommitmentRecord(fields);
    return !!rebuilt && rebuilt.record_hash === record.record_hash &&
      record.version === VERSION;
  }

  var api = { VERSION: VERSION, commitSeed: commitSeed, verifyReveal: verifyReveal,
    hashTaskSet: hashTaskSet, verifyTaskSet: verifyTaskSet,
    buildCommitmentRecord: buildCommitmentRecord,
    verifyCommitmentRecord: verifyCommitmentRecord, live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaCustody = api;
})(typeof window !== 'undefined' ? window : globalThis);
