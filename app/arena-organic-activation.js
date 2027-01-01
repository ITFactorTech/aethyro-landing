// Aethyro Arena — Organic intake activation, Terry-real-problem lane
// (local draft, no public surface, live_write=false).
// Prereg: docs/arena-organic-activation-prereg-2026-12-30.md
// Two-phase commit/reveal: Terry hash-commits a real problem locally
// (commitment file = hash only) before the system sees any content, then
// reveals the payload. Processing is fail-closed: schema, attestation,
// commitment match, timestamp ordering, quarantine screening (reused from
// arena-organic-intake.js), duplicate check, then the checker of record
// (injected; cap41 chain head in the processor script). ABSTAIN becomes a
// deficit candidate ONLY. No direct learning: submissions never train,
// tune, or enter evaluation/transfer/retention sets, count toward no n,
// and every submitted set is burned for promotion. organic_new counts
// only real attested prior-committed screened non-duplicate processed
// submissions — never fixtures, tests, or synthetic data. Ledger and
// receipts are hash-only; problem text never enters either.
(function (root) {
  'use strict';
  var SCHEMA_VERSION = 1;
  var LIMITS = { problem: 2000, claimed_answer: 500, context: 1000, claim_line: 500 };
  var CEILING = 'Diagnostic intake only: counts toward no evaluation n, ' +
    'establishes no baseline, licenses no capability or promotion claim. ' +
    'Provenance is Terry attestation only, not independently verified.';

  function canonical(v) {
    if (v === null || typeof v !== 'object') return JSON.stringify(v);
    if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
    return '{' + Object.keys(v).sort().map(function (k) {
      return JSON.stringify(k) + ':' + canonical(v[k]);
    }).join(',') + '}';
  }
  function sha256(str) {
    try {
      var c = (typeof require !== 'undefined') && require('crypto');
      if (c) return c.createHash('sha256').update(str, 'utf8').digest('hex');
    } catch (e) { /* fall through to pure implementation */ }
    return sha256Pure(str);
  }
  // Pure-JS SHA-256 (FIPS 180-4), UTF-8 input; same implementation as
  // arena-organic-intake.js, verified against Node crypto in tests.
  function sha256Pure(str) {
    var K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,
      0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,
      0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,
      0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
      0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,
      0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,
      0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,
      0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
      0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,
      0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,
      0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
    var bytes = unescape(encodeURIComponent(str)), len = bytes.length;
    var words = [], i, j;
    for (i = 0; i < len; i++) words[i >> 2] |= bytes.charCodeAt(i) << (24 - (i % 4) * 8);
    words[len >> 2] |= 0x80 << (24 - (len % 4) * 8);
    words[(((len + 8) >> 6) << 4) + 15] = len * 8;
    for (i = 0; i < words.length; i++) words[i] |= 0;
    var H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,
      0x1f83d9ab,0x5be0cd19];
    var rr = function (x, n) { return (x >>> n) | (x << (32 - n)); };
    for (i = 0; i < words.length; i += 16) {
      var w = words.slice(i, i + 16), a = H[0], b = H[1], cc = H[2], d = H[3],
        e = H[4], f = H[5], g = H[6], h = H[7];
      for (j = 0; j < 64; j++) {
        if (j >= 16) {
          var s0 = rr(w[j-15],7) ^ rr(w[j-15],18) ^ (w[j-15] >>> 3);
          var s1 = rr(w[j-2],17) ^ rr(w[j-2],19) ^ (w[j-2] >>> 10);
          w[j] = (w[j-16] + s0 + w[j-7] + s1) | 0;
        }
        var S1 = rr(e,6) ^ rr(e,11) ^ rr(e,25);
        var ch = (e & f) ^ (~e & g);
        var t1 = (h + S1 + ch + K[j] + (w[j] | 0)) | 0;
        var S0 = rr(a,2) ^ rr(a,13) ^ rr(a,22);
        var maj = (a & b) ^ (a & cc) ^ (b & cc);
        var t2 = (S0 + maj) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0;
        d = cc; cc = b; b = a; a = (t1 + t2) | 0;
      }
      H = [(H[0]+a)|0,(H[1]+b)|0,(H[2]+cc)|0,(H[3]+d)|0,
           (H[4]+e)|0,(H[5]+f)|0,(H[6]+g)|0,(H[7]+h)|0];
    }
    return H.map(function (x) {
      return ('0000000' + (x >>> 0).toString(16)).slice(-8);
    }).join('');
  }
  function intake() {
    if (typeof require !== 'undefined') {
      try { return require('./arena-organic-intake.js'); } catch (e) { /* fall through */ }
    }
    return root.ArenaOrganicIntake || null;
  }
  function isIso(s) { return typeof s === 'string' && !isNaN(Date.parse(s)); }
  function coreOf(p) {
    return { problem: p.problem, claimed_answer: p.claimed_answer,
      context: p.context || null, claim_line: p.claim_line || null,
      nonce: p.nonce };
  }
  function commitmentHex(payloadLike) { return sha256(canonical(coreOf(payloadLike))); }

  // --- Terry-side builders (form) ---
  function buildCommitmentFile(fields, nonce, createdAt) {
    return { schema_version: SCHEMA_VERSION, kind: 'arena_organic_commitment',
      alg: 'sha256', commitment_hash: commitmentHex(Object.assign({}, fields, { nonce: nonce })),
      created_at: createdAt, contains_problem_text: false, live_write: false };
  }
  function buildPayload(fields, nonce, submittedAt) {
    return { schema_version: SCHEMA_VERSION, origin: 'terry_real',
      problem: fields.problem, claimed_answer: fields.claimed_answer,
      context: fields.context || null, claim_line: fields.claim_line || null,
      nonce: nonce,
      attestation: { real_problem: true, authored_by_terry: true,
        not_agent_authored: true },
      consent: { research_quarantine: true },
      submitted_at: submittedAt || null };
  }

  // --- validation (fail-closed) ---
  var PAYLOAD_FIELDS = ['schema_version', 'origin', 'problem', 'claimed_answer',
    'context', 'claim_line', 'nonce', 'attestation', 'consent', 'submitted_at'];
  function validatePayload(p, fixture) {
    var reasons = [];
    if (!p || typeof p !== 'object' || Array.isArray(p)) return ['not_an_object'];
    Object.keys(p).forEach(function (k) {
      if (PAYLOAD_FIELDS.indexOf(k) < 0) reasons.push('unknown_field:' + k);
    });
    if (p.schema_version !== SCHEMA_VERSION) reasons.push('bad:schema_version');
    if (fixture) {
      if (p.origin !== 'synthetic_fixture') reasons.push('fixture_mode_requires_synthetic_origin');
    } else if (p.origin !== 'terry_real') {
      reasons.push('origin_not_terry_real');
    }
    ['problem', 'claimed_answer'].forEach(function (f) {
      if (typeof p[f] !== 'string' || !p[f].trim()) reasons.push('missing:' + f);
      else if (p[f].length > LIMITS[f]) reasons.push('oversized:' + f);
    });
    ['context', 'claim_line'].forEach(function (f) {
      if (p[f] != null && (typeof p[f] !== 'string' || p[f].length > LIMITS[f]))
        reasons.push('bad:' + f);
    });
    if (typeof p.nonce !== 'string' || !/^[0-9a-f]{32,64}$/.test(p.nonce))
      reasons.push('bad:nonce');
    var a = p.attestation || {};
    if (!fixture && !(a.real_problem === true && a.authored_by_terry === true &&
        a.not_agent_authored === true)) reasons.push('attestation_missing');
    if (!p.consent || p.consent.research_quarantine !== true)
      reasons.push('consent_missing');
    if (p.consent && p.consent.public_display === true)
      reasons.push('public_display_not_available');
    if (p.submitted_at != null && !isIso(p.submitted_at)) reasons.push('bad:submitted_at');
    return reasons;
  }
  function validateCommitmentFile(c) {
    var reasons = [];
    if (!c || typeof c !== 'object' || Array.isArray(c)) return ['commitment_missing'];
    if (c.kind !== 'arena_organic_commitment') reasons.push('bad:commitment_kind');
    if (c.alg !== 'sha256' || !/^[0-9a-f]{64}$/.test(c.commitment_hash || ''))
      reasons.push('bad:commitment_hash');
    if (!isIso(c.created_at)) reasons.push('bad:commitment_created_at');
    if (c.contains_problem_text !== false) reasons.push('commitment_must_be_hash_only');
    ['problem', 'claimed_answer', 'context', 'claim_line', 'nonce'].forEach(function (f) {
      if (c[f] != null) reasons.push('commitment_contains_text:' + f);
    });
    return reasons;
  }

  // --- ledger ---
  function emptyLedger() {
    return { schema_version: SCHEMA_VERSION, kind: 'arena_organic_ledger',
      organic_new: 0, organic_new_processed_total: 0, deficit_candidates: 0,
      ceiling: CEILING, entries: [], live_write: false };
  }
  function computeCounts(ledger) {
    var active = ledger.entries.filter(function (e) { return e.status === 'processed'; });
    return {
      organic_new: active.length,
      organic_new_processed_total: ledger.entries.length,
      deficit_candidates: active.filter(function (e) {
        return e.deficit_candidate_only === true; }).length };
  }
  function withCounts(ledger) {
    var c = computeCounts(ledger);
    ledger.organic_new = c.organic_new;
    ledger.organic_new_processed_total = c.organic_new_processed_total;
    ledger.deficit_candidates = c.deficit_candidates;
    return ledger;
  }
  function verifyLedger(ledger) {
    if (!ledger || ledger.kind !== 'arena_organic_ledger' ||
        !Array.isArray(ledger.entries) || ledger.live_write !== false)
      return { ok: false, reason: 'bad_ledger_shape', live_write: false };
    for (var i = 0; i < ledger.entries.length; i++) {
      var e = ledger.entries[i];
      var prev = i ? ledger.entries[i - 1].entry_hash : 'GENESIS';
      if (e.prev_hash !== prev) return { ok: false, at: i, reason: 'prev_hash_mismatch', live_write: false };
      if (e.live_write !== false || e.promotion_eligible !== false ||
          e.training_eligible !== false || e.evaluation_eligible !== false ||
          e.burned_for_promotion !== true || e.counts_toward_n !== false)
        return { ok: false, at: i, reason: 'authority_flags_not_false', live_write: false };
      if (e.status === 'processed') {
        var body = Object.assign({}, e); delete body.entry_hash;
        if (sha256(canonical(body)) !== e.entry_hash)
          return { ok: false, at: i, reason: 'entry_hash_mismatch', live_write: false };
      } // tombstoned: status changed by design; commitment_hash is the receipt
    }
    var c = computeCounts(ledger);
    if (ledger.organic_new !== c.organic_new ||
        ledger.organic_new_processed_total !== c.organic_new_processed_total ||
        ledger.deficit_candidates !== c.deficit_candidates)
      return { ok: false, reason: 'counts_mismatch', live_write: false };
    return { ok: true, entries: ledger.entries.length,
      organic_new: c.organic_new, live_write: false };
  }
  function tombstoneEntry(ledger, commitmentHash) {
    var copy = JSON.parse(JSON.stringify(ledger));
    var e = copy.entries.filter(function (x) {
      return x.commitment_hash === commitmentHash && x.status === 'processed'; })[0];
    if (!e) return { ok: false, reason: 'not_found_or_already_tombstoned',
      ledger: ledger, live_write: false };
    e.status = 'tombstoned'; e.deficit_candidate_only = false;
    return { ok: true, ledger: withCounts(copy), live_write: false };
  }

  // --- commitment registry (hash-only, append-only events) ---
  // Recorded BEFORE reveal: proves ordering without seeing problem text.
  // Events are immutable and hash-chained; pending = recorded, not yet
  // revealed_processed. No problem text/nonce ever enters the registry.
  function emptyCommitmentRegistry() {
    return { schema_version: SCHEMA_VERSION,
      kind: 'arena_organic_commitment_registry',
      pending: 0, recorded_total: 0, revealed_processed_total: 0,
      ceiling: CEILING, entries: [], live_write: false };
  }
  function registryCounts(reg) {
    var recorded = {}, revealed = {};
    reg.entries.forEach(function (e) {
      if (e.event === 'recorded') recorded[e.commitment_hash] = 1;
      if (e.event === 'revealed_processed') revealed[e.commitment_hash] = 1;
    });
    var pending = Object.keys(recorded).filter(function (h) {
      return !revealed[h]; }).length;
    return { pending: pending,
      recorded_total: Object.keys(recorded).length,
      revealed_processed_total: Object.keys(revealed).length };
  }
  function withRegistryCounts(reg) {
    var c = registryCounts(reg);
    reg.pending = c.pending; reg.recorded_total = c.recorded_total;
    reg.revealed_processed_total = c.revealed_processed_total;
    return reg;
  }
  function verifyCommitmentRegistry(reg) {
    if (!reg || reg.kind !== 'arena_organic_commitment_registry' ||
        !Array.isArray(reg.entries) || reg.live_write !== false)
      return { ok: false, reason: 'bad_registry_shape', live_write: false };
    var seenRecorded = {}, seenRevealed = {};
    for (var i = 0; i < reg.entries.length; i++) {
      var e = reg.entries[i];
      var prev = i ? reg.entries[i - 1].entry_hash : 'GENESIS';
      if (e.prev_hash !== prev)
        return { ok: false, at: i, reason: 'prev_hash_mismatch', live_write: false };
      if (e.live_write !== false || e.contains_problem_text !== false ||
          !/^[0-9a-f]{64}$/.test(e.commitment_hash || '') ||
          ['recorded', 'revealed_processed'].indexOf(e.event) < 0 ||
          e.problem != null || e.claimed_answer != null || e.nonce != null)
        return { ok: false, at: i, reason: 'registry_entry_not_hash_only', live_write: false };
      var body = Object.assign({}, e); delete body.entry_hash;
      if (sha256(canonical(body)) !== e.entry_hash)
        return { ok: false, at: i, reason: 'entry_hash_mismatch', live_write: false };
      if (e.event === 'recorded') {
        if (seenRecorded[e.commitment_hash])
          return { ok: false, at: i, reason: 'duplicate_recorded', live_write: false };
        seenRecorded[e.commitment_hash] = 1;
      } else {
        if (!seenRecorded[e.commitment_hash] || seenRevealed[e.commitment_hash])
          return { ok: false, at: i, reason: 'reveal_without_pending_record', live_write: false };
        seenRevealed[e.commitment_hash] = 1;
      }
    }
    var c = registryCounts(reg);
    if (reg.pending !== c.pending || reg.recorded_total !== c.recorded_total ||
        reg.revealed_processed_total !== c.revealed_processed_total)
      return { ok: false, reason: 'counts_mismatch', live_write: false };
    return { ok: true, entries: reg.entries.length, pending: c.pending,
      recorded_total: c.recorded_total, live_write: false };
  }
  function appendRegistryEvent(reg, event) {
    var next = JSON.parse(JSON.stringify(reg));
    event.seq = next.entries.length + 1;
    event.contains_problem_text = false;
    event.live_write = false;
    event.prev_hash = next.entries.length
      ? next.entries[next.entries.length - 1].entry_hash : 'GENESIS';
    event.entry_hash = sha256(canonical(event));
    next.entries.push(event);
    return withRegistryCounts(next);
  }
  function recordCommitment(registry, commitmentFile, receivedAt) {
    var reg = registry || emptyCommitmentRegistry();
    function done(status, reasons, extra) {
      return Object.assign({ status: status, reasons: reasons || [],
        registry: reg, pending: registryCounts(reg).pending,
        ceiling: CEILING, live_write: false }, extra || {});
    }
    var v = verifyCommitmentRegistry(reg);
    if (!v.ok) return done('rejected', ['registry_invalid:' + v.reason]);
    var reasons = validateCommitmentFile(commitmentFile);
    if (!isIso(receivedAt)) reasons.push('commitment_received_at_missing');
    if (!reasons.length &&
        Date.parse(commitmentFile.created_at) > Date.parse(receivedAt))
      reasons.push('commitment_created_after_received');
    if (reasons.length) return done('rejected', reasons);
    var hash = commitmentFile.commitment_hash;
    var existing = reg.entries.filter(function (e) {
      return e.event === 'recorded' && e.commitment_hash === hash; })[0];
    if (existing) return done('duplicate', ['commitment_already_recorded'],
      { commitment_hash: hash,
        commitment_received_at: existing.commitment_received_at });
    var next = appendRegistryEvent(reg, { event: 'recorded',
      commitment_hash: hash,
      commitment_created_at: commitmentFile.created_at,
      commitment_received_at: receivedAt,
      timestamps_are_recorded_not_cryptographic_proof: true });
    return { status: 'recorded', reasons: [], commitment_hash: hash,
      commitment_received_at: receivedAt, registry: next,
      pending: next.pending, ceiling: CEILING, live_write: false };
  }
  function pendingCommitment(registry, hash) {
    if (!registry || !Array.isArray(registry.entries)) return null;
    var revealed = registry.entries.some(function (e) {
      return e.event === 'revealed_processed' && e.commitment_hash === hash; });
    if (revealed) return null;
    return registry.entries.filter(function (e) {
      return e.event === 'recorded' && e.commitment_hash === hash; })[0] || null;
  }
  function markCommitmentRevealed(registry, hash, processedAt) {
    return appendRegistryEvent(registry, { event: 'revealed_processed',
      commitment_hash: hash, processed_at: processedAt,
      timestamps_are_recorded_not_cryptographic_proof: true });
  }

  // --- processing (the only path that can increment organic_new) ---
  function processSubmission(input) {
    input = input || {};
    var fixture = input.fixture === true;
    var ledger = input.ledger || emptyLedger();
    function done(status, reasons, extra) {
      return Object.assign({ status: status, reasons: reasons || [],
        counts_toward_organic_new: false, ledger: ledger,
        organic_new: computeCounts(ledger).organic_new,
        ceiling: CEILING, live_write: false }, extra || {});
    }
    var v = verifyLedger(ledger);
    if (!v.ok) return done('rejected', ['ledger_invalid:' + v.reason]);
    var reasons = validatePayload(input.payload, fixture)
      .concat(validateCommitmentFile(input.commitmentFile));
    if (reasons.length) return done('rejected', reasons);
    var p = input.payload, c = input.commitmentFile;
    var hex;
    try { hex = commitmentHex(p); } catch (e) {
      return done('rejected', ['commitment_error_fail_closed']); }
    if (hex !== c.commitment_hash)
      return done('rejected', ['commitment_hash_mismatch'],
        { commitment_hash: c.commitment_hash });
    // Prior-commitment ordering: recorded receipt must precede processing.
    if (!isIso(input.commitmentReceivedAt))
      return done('rejected', ['commitment_received_at_missing_uncommitted_reveal'],
        { commitment_hash: hex });
    if (!isIso(input.processedAt))
      return done('rejected', ['processed_at_missing'], { commitment_hash: hex });
    if (!(Date.parse(c.created_at) <= Date.parse(input.commitmentReceivedAt) &&
          Date.parse(input.commitmentReceivedAt) < Date.parse(input.processedAt)))
      return done('rejected', ['commitment_ordering_violation'],
        { commitment_hash: hex });
    // Registry enforcement (when supplied): reveal must match a pending
    // hash-only record made before reveal, with identical received-at.
    var registry = input.commitmentRegistry || null;
    if (fixture && registry)
      return done('rejected', ['fixture_cannot_use_commitment_registry'],
        { commitment_hash: hex });
    if (registry) {
      var rv = verifyCommitmentRegistry(registry);
      if (!rv.ok) return done('rejected',
        ['commitment_registry_invalid:' + rv.reason], { commitment_hash: hex });
      var pending = pendingCommitment(registry, hex);
      if (!pending) return done('rejected',
        ['commitment_not_recorded_or_already_revealed'],
        { commitment_hash: hex });
      if (pending.commitment_received_at !== input.commitmentReceivedAt ||
          pending.commitment_created_at !== c.created_at)
        return done('rejected', ['commitment_registry_mismatch'],
          { commitment_hash: hex });
    }
    // Sanitized, fail-closed; raw form never stored or echoed.
    var I = intake();
    if (!I || typeof I.screen !== 'function' || typeof I.shapeOf !== 'function')
      return done('rejected', ['screener_unavailable_fail_closed'],
        { commitment_hash: hex });
    var screenReasons = [];
    ['problem', 'claimed_answer', 'context', 'claim_line'].forEach(function (f) {
      if (p[f] != null) I.screen(p[f]).reasons.forEach(function (r) {
        screenReasons.push(f + ':' + r); });
    });
    if (screenReasons.length)
      return done('rejected', screenReasons, { commitment_hash: hex });
    var shapeHash = sha256('shape:' + I.shapeOf(p.problem));
    var dup = ledger.entries.filter(function (e) { return e.status === 'processed'; })
      .filter(function (e) {
        return e.commitment_hash === hex || e.shape_hash === shapeHash; })[0];
    if (dup) return done('duplicate',
      [dup.commitment_hash === hex ? 'exact_duplicate' : 'shape_duplicate'],
      { commitment_hash: hex, duplicate_of_seq: dup.seq });
    // Checker of record decides; unavailable/error => reject, never guess
    // a verdict and never count. (ABSTAIN is a checker verdict, not an error.)
    if (typeof input.checker !== 'function')
      return done('rejected', ['checker_unavailable_fail_closed'],
        { commitment_hash: hex });
    var checkedText = p.claim_line ? 'claim_line' : 'problem';
    var verdict, kind = null;
    try {
      var r = input.checker(p.claim_line || p.problem);
      verdict = r && r.verdict; kind = (r && r.kind) || null;
    } catch (e) { verdict = null; }
    if (['ANSWER', 'REJECT', 'ABSTAIN'].indexOf(verdict) < 0)
      return done('rejected', ['checker_error_fail_closed'],
        { commitment_hash: hex });
    var deficit = verdict === 'ABSTAIN';
    if (fixture) {
      // Fixtures exercise the mechanism and can never touch the real ledger.
      return done('fixture_processed', [], { commitment_hash: hex,
        verdict: verdict, checker_kind: kind, checked_text: checkedText,
        deficit_candidate_only: deficit, synthetic: true,
        provenance: 'synthetic_fixture_never_counts' });
    }
    var next = JSON.parse(JSON.stringify(ledger));
    var entry = {
      seq: next.entries.length + 1, status: 'processed',
      commitment_hash: hex, shape_hash: shapeHash,
      verdict: verdict, checker_kind: kind, checked_text: checkedText,
      deficit_candidate_only: deficit, requires_human_review: deficit,
      establishes_baseline_lacked: false,
      provenance: 'terry_attestation_only',
      commitment_created_at: c.created_at,
      commitment_received_at: input.commitmentReceivedAt,
      processed_at: input.processedAt,
      timestamps_are_recorded_not_cryptographic_proof: true,
      burned_for_promotion: true, counts_toward_n: false,
      training_eligible: false, evaluation_eligible: false,
      promotion_eligible: false, live_write: false,
      prev_hash: next.entries.length
        ? next.entries[next.entries.length - 1].entry_hash : 'GENESIS'
    };
    entry.entry_hash = sha256(canonical(entry));
    next.entries.push(entry);
    withCounts(next);
    return { status: 'processed', reasons: [], commitment_hash: hex,
      verdict: verdict, checker_kind: kind, checked_text: checkedText,
      deficit_candidate_only: deficit, requires_human_review: deficit,
      establishes_baseline_lacked: false,
      counts_toward_organic_new: true, organic_new: next.organic_new,
      deficit_candidates: next.deficit_candidates,
      provenance: 'terry_attestation_only', entry: entry, ledger: next,
      commitmentRegistry: registry
        ? markCommitmentRevealed(registry, hex, input.processedAt) : null,
      ceiling: CEILING, live_write: false };
  }

  function promotionEligibility() {
    return { eligible: false, reason: 'submitted_sets_burned_for_promotion',
      live_write: false };
  }
  function exportForTraining() { throw new Error('no_direct_learning_from_submissions'); }
  function exportForEvaluation() { throw new Error('submissions_never_enter_evaluation_sets'); }
  function exportForPromotion() { throw new Error('submitted_sets_burned_for_promotion'); }

  var api = { SCHEMA_VERSION: SCHEMA_VERSION, LIMITS: LIMITS, CEILING: CEILING,
    commitmentHex: commitmentHex, buildCommitmentFile: buildCommitmentFile,
    buildPayload: buildPayload, validatePayload: validatePayload,
    validateCommitmentFile: validateCommitmentFile,
    emptyLedger: emptyLedger, computeCounts: computeCounts,
    verifyLedger: verifyLedger, tombstoneEntry: tombstoneEntry,
    emptyCommitmentRegistry: emptyCommitmentRegistry,
    verifyCommitmentRegistry: verifyCommitmentRegistry,
    recordCommitment: recordCommitment,
    pendingCommitment: pendingCommitment,
    processSubmission: processSubmission,
    promotionEligibility: promotionEligibility,
    exportForTraining: exportForTraining, exportForEvaluation: exportForEvaluation,
    exportForPromotion: exportForPromotion, live_write: false,
    _sha256PureForTest: sha256Pure };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaOrganicActivation = api;
})(typeof window !== 'undefined' ? window : globalThis);
