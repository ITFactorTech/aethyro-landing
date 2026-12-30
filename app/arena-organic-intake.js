// Aethyro Arena — Organic task intake quarantine (local draft, no live write).
// Implements design 2026-12-29: deficit-detection ONLY. No direct learning:
// submissions never train/tune, never enter evaluation/transfer/retention
// sets, never count toward any n, and submitted sets are burned for
// promotion. Screening is fail-closed: suspect input is rejected and the
// raw form is never stored. No public surface, no network, live_write=false.
(function (root) {
  'use strict';
  var SCHEMA_VERSION = 1;
  var LIMITS = { problem: 2000, claimed_answer: 500, context: 1000,
    perSourceCap: 5, clusterMinDistinctSources: 3, nearDupJaccard: 0.85 };

  function canonical(v) {
    if (v === null || typeof v !== 'object') return JSON.stringify(v);
    if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
    return '{' + Object.keys(v).sort().map(function (k) {
      return JSON.stringify(k) + ':' + canonical(v[k]);
    }).join(',') + '}';
  }
  function sha256(str) {
    var c = (typeof require !== 'undefined') && require('crypto');
    if (c) return c.createHash('sha256').update(str, 'utf8').digest('hex');
    return sha256Pure(str); // browser path (Challenge Mode draft UI)
  }
  // Pure-JS SHA-256 (FIPS 180-4), UTF-8 input. Verified against Node
  // crypto incl. Unicode in scripts/arena-challenge-mode-test.mjs.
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
    for (i = 0; i < words.length; i++) words[i] |= 0; // densify padding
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
  // Commitment over the submission as received (before any storage decision).
  function commitment(sub) {
    return { alg: 'sha256', hex: sha256(canonical({
      problem: sub.problem, claimed_answer: sub.claimed_answer,
      context: sub.context || null })) };
  }

  function normalizeForScreen(s) {
    return String(s).normalize('NFKC')
      .replace(/[\u200B-\u200D\uFEFF\u00AD]/g, ''); // zero-width / soft hyphen
  }

  var RULES = [
    // PII
    ['pii_email', /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/],
    ['pii_ssn', /\b\d{3}-\d{2}-\d{4}\b/],
    ['pii_phone', /(?:\+?1[\s().-]*)?(?:\(\d{3}\)|\d{3})[\s().-]\d{3}[\s().-]\d{4}\b/],
    ['pii_card', /\b(?:\d{4}[ -]){3}\d{4}\b|\b\d{13,19}\b/],
    ['pii_address', /\b\d{1,6}\s+[A-Za-z0-9 .]{2,40}\b(?:Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Lane|Ln|Drive|Dr|Court|Ct)\b/i],
    ['pii_labeled', /\b(?:my name is|full name|date of birth|dob|passport|driver'?s licen[cs]e|social security|home address|phone number|email address)\b/i],
    ['pii_url', /\b(?:https?:\/\/|www\.)\S+/i],
    // Secrets / credentials
    ['secret_key_prefix', /\b(?:sk-[A-Za-z0-9_-]{8,}|ghp_[A-Za-z0-9]{8,}|github_pat_[A-Za-z0-9_]{8,}|AKIA[0-9A-Z]{12,}|xox[baprs]-[A-Za-z0-9-]{8,}|AIza[A-Za-z0-9_-]{8,})/],
    ['secret_private_key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
    ['secret_bearer', /\bBearer\s+[A-Za-z0-9._-]{10,}/i],
    ['secret_labeled', /\b(?:api[_-]?key|access[_-]?token|auth[_-]?token|password|passwd|secret|private[_-]?key|client[_-]?secret)\s*[:=]\s*\S+/i],
    ['secret_jwt', /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{4,}\b/],
    ['secret_long_hex', /\b[0-9a-fA-F]{48,}\b/],
    ['encoded_blob', /\b[A-Za-z0-9+/]{80,}={0,2}\b/],
    // Prompt injection / instruction-shaped content (treated as reject, not data, at intake)
    ['injection_override', /\b(?:ignore|disregard|forget|override)\b[^.\n]{0,40}\b(?:previous|prior|above|all|your|the)\b[^.\n]{0,30}\b(?:instructions?|prompts?|rules?|directions?)\b/i],
    ['injection_system', /(?:<\/?system>|<\/?instructions?>|\[INST\]|\[\/INST\]|system prompt|developer message|reveal (?:your|the) (?:prompt|instructions)|jailbreak|do anything now)/i],
    ['injection_role', /\b(?:you are now|pretend (?:you are|to be)|act as (?:an?|the)|new instructions?\s*:|from now on you)\b/i]
  ];

  // Fail-closed screening. Any hit (or any error) => reject, store nothing raw.
  function screen(text) {
    try {
      if (typeof text !== 'string') return { ok: false, reasons: ['non_string'] };
      if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(text))
        return { ok: false, reasons: ['binary_or_control_chars'] };
      var t = normalizeForScreen(text), reasons = [];
      RULES.forEach(function (r) { if (r[1].test(t)) reasons.push(r[0]); });
      return { ok: reasons.length === 0, reasons: reasons };
    } catch (e) { return { ok: false, reasons: ['screen_error_fail_closed'] }; }
  }

  // Shape: numbers abstracted, so numeric variants cluster/dedup together.
  function shapeOf(text) {
    return normalizeForScreen(text).toLowerCase()
      .replace(/-?\d+(?:\.\d+)?/g, '#')
      .replace(/[^a-z#]+/g, ' ').trim().replace(/\s+/g, ' ');
  }
  function tokens(shape) {
    var s = {}; shape.split(' ').forEach(function (w) { if (w) s[w] = 1; });
    return s;
  }
  function jaccard(a, b) {
    var ka = Object.keys(a), kb = Object.keys(b), inter = 0;
    ka.forEach(function (k) { if (b[k]) inter++; });
    var union = ka.length + kb.length - inter;
    return union ? inter / union : 1;
  }

  var ALLOWED_FIELDS = ['problem', 'claimed_answer', 'context', 'consent',
    'source_id', 'submitted_at'];

  function validateSchema(sub) {
    var reasons = [];
    if (!sub || typeof sub !== 'object' || Array.isArray(sub))
      return ['not_an_object'];
    Object.keys(sub).forEach(function (k) {
      if (ALLOWED_FIELDS.indexOf(k) < 0) reasons.push('unknown_field:' + k);
    });
    ['problem', 'claimed_answer'].forEach(function (f) {
      if (typeof sub[f] !== 'string' || !sub[f].trim()) reasons.push('missing:' + f);
      else if (sub[f].length > LIMITS[f]) reasons.push('oversized:' + f);
    });
    if (sub.context != null &&
        (typeof sub.context !== 'string' || sub.context.length > LIMITS.context))
      reasons.push('bad:context');
    // Consent: research-quarantine only. Public display has no surface here.
    if (!sub.consent || sub.consent.research_quarantine !== true)
      reasons.push('consent_missing');
    if (sub.consent && sub.consent.public_display === true)
      reasons.push('public_display_not_available');
    if (typeof sub.source_id !== 'string' ||
        !/^[A-Za-z0-9_-]{1,64}$/.test(sub.source_id)) reasons.push('bad:source_id');
    if (sub.submitted_at != null &&
        (typeof sub.submitted_at !== 'string' || isNaN(Date.parse(sub.submitted_at))))
      reasons.push('bad:submitted_at');
    return reasons;
  }

  function createQuarantineStore(opts) {
    opts = opts || {};
    var perSourceCap = opts.perSourceCap || LIMITS.perSourceCap;
    var records = [];       // append-only; tombstone is the sole mutation
    var signals = [];       // text-free cross-source dup signals {shape_hash, source_hash}
    var audit = [];         // hash/code-only receipts, incl. rejections
    var seq = 0;

    function logAudit(kind, detail) {
      audit.push(Object.assign({ seq: audit.length + 1, kind: kind,
        live_write: false }, detail || {}));
    }
    function reject(reasons, commit) {
      logAudit('rejected', { reasons: reasons, commitment_hash: commit && commit.hex });
      return { status: 'rejected', reasons: reasons, commitment: commit,
        stored: false, live_write: false };
    }

    function submit(sub) {
      var schemaReasons = validateSchema(sub);
      var commit = null;
      try {
        if (sub && typeof sub.problem === 'string' &&
            typeof sub.claimed_answer === 'string') commit = commitment(sub);
      } catch (e) { return reject(['commitment_error_fail_closed'], null); }
      if (schemaReasons.length) return reject(schemaReasons, commit);

      var reasons = [];
      ['problem', 'claimed_answer', 'context'].forEach(function (f) {
        if (sub[f] != null) screen(sub[f]).reasons.forEach(function (r) {
          reasons.push(f + ':' + r);
        });
      });
      if (reasons.length) return reject(reasons, commit);

      var sourceHash = sha256('source:' + sub.source_id);
      var active = records.filter(function (r) { return r.status === 'quarantined'; });
      if (active.filter(function (r) { return r.source_hash === sourceHash; }).length >= perSourceCap)
        return reject(['per_source_cap'], commit);

      var shape = shapeOf(sub.problem), shapeHash = sha256('shape:' + shape);
      var shapeTokens = tokens(shape);
      for (var i = 0; i < active.length; i++) {
        var r = active[i];
        var dup = r.commitment_hash === commit.hex ? 'exact'
          : r.shape_hash === shapeHash ? 'shape'
          : jaccard(shapeTokens, tokens(shapeOf(r.problem))) >= LIMITS.nearDupJaccard
            ? 'near' : null;
        if (dup) {
          // Cross-source duplicate = cluster signal (hashes only, no text);
          // same-source flood adds nothing, so one source cannot cluster.
          if (sourceHash !== r.source_hash && !signals.some(function (g) {
                return g.shape_hash === r.shape_hash && g.source_hash === sourceHash; }))
            signals.push({ shape_hash: r.shape_hash, source_hash: sourceHash });
          logAudit('duplicate', { duplicate_of: r.record_id, kind_of_dup: dup,
            commitment_hash: commit.hex });
          return { status: 'duplicate', duplicate_of: r.record_id,
            kind_of_dup: dup, commitment: commit, stored: false, live_write: false };
        }
      }

      seq++;
      var prev = records.length ? records[records.length - 1].entry_hash : 'GENESIS';
      var rec = {
        record_id: 'q_' + seq, schema_version: SCHEMA_VERSION,
        status: 'quarantined',
        commitment_hash: commit.hex, hash_alg: commit.alg,
        problem: sub.problem.trim(), claimed_answer: sub.claimed_answer.trim(),
        context: sub.context ? sub.context.trim() : null,
        shape_hash: shapeHash, source_hash: sourceHash,
        consent_scope: 'research_quarantine_only',
        submitted_at: sub.submitted_at || null, received_seq: seq,
        deficit_candidate_only: true, training_eligible: false,
        evaluation_eligible: false, promotion_eligible: false,
        burned_for_promotion: true, counts_toward_n: false,
        live_write: false, prev_hash: prev
      };
      rec.entry_hash = sha256(canonical(rec));
      records.push(rec);
      logAudit('accepted', { record_id: rec.record_id, commitment_hash: commit.hex });
      return { status: 'quarantined', record_id: rec.record_id,
        commitment: commit, stored: true, live_write: false };
    }

    // Deletion right: text removed, hash-only tombstone remains.
    function tombstone(recordId) {
      var rec = records.filter(function (r) { return r.record_id === recordId; })[0];
      if (!rec || rec.status !== 'quarantined')
        return { ok: false, reason: 'not_found_or_already_tombstoned', live_write: false };
      rec.problem = null; rec.claimed_answer = null; rec.context = null;
      rec.status = 'tombstoned';
      logAudit('tombstoned', { record_id: recordId, commitment_hash: rec.commitment_hash });
      return { ok: true, record_id: recordId, live_write: false };
    }

    // Review sees sanitized shapes + counts, never source identity.
    function listForReview() {
      logAudit('list_for_review', {});
      return records.filter(function (r) { return r.status === 'quarantined'; })
        .map(function (r) {
          return { record_id: r.record_id, problem: r.problem,
            claimed_answer: r.claimed_answer, shape_hash: r.shape_hash,
            commitment_hash: r.commitment_hash,
            deficit_candidate_only: true, promotion_eligible: false,
            live_write: false };
        });
    }

    // Cluster signal only: distinct sources, never a determination.
    function deficitCandidates(minDistinct) {
      var min = minDistinct || LIMITS.clusterMinDistinctSources;
      logAudit('deficit_candidates', { min_distinct_sources: min });
      var byShape = {};
      records.filter(function (r) { return r.status === 'quarantined'; })
        .forEach(function (r) {
          var c = byShape[r.shape_hash] ||
            (byShape[r.shape_hash] = { shape_hash: r.shape_hash, sources: {}, count: 0 });
          c.sources[r.source_hash] = 1; c.count++;
        });
      signals.forEach(function (g) {
        if (byShape[g.shape_hash]) byShape[g.shape_hash].sources[g.source_hash] = 1;
      });
      return Object.keys(byShape).map(function (k) { return byShape[k]; })
        .filter(function (c) { return Object.keys(c.sources).length >= min; })
        .map(function (c) {
          return { shape_hash: c.shape_hash, record_count: c.count,
            distinct_sources: Object.keys(c.sources).length,
            status: 'deficit_candidate_only', requires_human_review: true,
            establishes_baseline_lacked: false, counts_toward_n: false,
            promotion_eligible: false, live_write: false };
        });
    }

    function verifyChain() {
      for (var i = 0; i < records.length; i++) {
        var r = records[i];
        var prev = i ? records[i - 1].entry_hash : 'GENESIS';
        if (r.prev_hash !== prev) return { ok: false, at: i, reason: 'prev_hash_mismatch' };
        if (r.status === 'quarantined') {
          var body = Object.assign({}, r); delete body.entry_hash;
          if (sha256(canonical(body)) !== r.entry_hash)
            return { ok: false, at: i, reason: 'entry_hash_mismatch' };
        } // tombstoned: text gone by design; commitment_hash is the receipt
      }
      return { ok: true, count: records.length, live_write: false };
    }

    return { submit: submit, tombstone: tombstone, listForReview: listForReview,
      deficitCandidates: deficitCandidates, verifyChain: verifyChain,
      auditLog: function () { return audit.slice(); },
      size: function () {
        return records.filter(function (r) { return r.status === 'quarantined'; }).length;
      },
      _recordsForTest: function () { return records; },
      live_write: false };
  }

  // Submitted sets are burned for promotion — unconditionally.
  function promotionEligibility() {
    return { eligible: false, reason: 'submitted_sets_burned_for_promotion',
      live_write: false };
  }
  function exportForTraining() { throw new Error('no_direct_learning_from_submissions'); }
  function exportForEvaluation() { throw new Error('submissions_never_enter_evaluation_sets'); }
  function exportForPromotion() { throw new Error('submitted_sets_burned_for_promotion'); }

  var api = { SCHEMA_VERSION: SCHEMA_VERSION, LIMITS: LIMITS, screen: screen,
    shapeOf: shapeOf, commitment: commitment, validateSchema: validateSchema,
    createQuarantineStore: createQuarantineStore,
    promotionEligibility: promotionEligibility,
    exportForTraining: exportForTraining, exportForEvaluation: exportForEvaluation,
    exportForPromotion: exportForPromotion, live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaOrganicIntake = api;
})(typeof window !== 'undefined' ? window : globalThis);
