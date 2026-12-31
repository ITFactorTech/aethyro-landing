// Aethyro Arena Verified Skill Registry — pure validator/projector
// (local draft, no live write, NOT public, no promotion).
// Prereg: docs/arena-skill-registry-prereg-2026-12-30.md
// "Verified" = record/mechanism hashes and ledger chains were recomputed
// by the builder at build time. Integrity only: not secrecy, not general
// intelligence, not promotion. Tier derives from each record, never from
// counts or outcome; any laundering or tampering fails closed here.
(function (root) {
  'use strict';
  var REGISTRY_VERSION = 1;
  var TIERS = ['pilot', 'promotion'];
  var KINDS = ['cap', 'compose', 'promo'];
  var HEX64 = /^[0-9a-f]{64}$/;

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
    } catch (e) { /* fall through */ }
    var h = 2166136261; // browser fallback, labelled by prefix
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return 'fnv1a32-' + ('0000000' + (h >>> 0).toString(16)).slice(-8);
  }
  function registryHash(reg) {
    return sha256(canonical({ summary: reg && reg.summary, entries: reg && reg.entries }));
  }
  function countsOk(c) {
    if (!c || typeof c !== 'object') return false;
    var keys = ['n', 'fully_completed', 'correct_pass', 'wrong_pass', 'abstained'];
    for (var i = 0; i < keys.length; i++) {
      var v = c[keys[i]];
      if (!Number.isInteger(v) || v < 0 || v > c.n) return false;
    }
    return c.n > 0;
  }

  // Validate one entry; returns array of problem strings (empty = valid).
  function validateEntry(e) {
    var p = [];
    if (!e || typeof e !== 'object') return ['entry_missing'];
    var id = e.capability_id || '(missing id)';
    function bad(code) { p.push(id + ':' + code); }
    if (!e.capability_id || typeof e.capability_id !== 'string') bad('capability_id_missing');
    if (KINDS.indexOf(e.kind) < 0) bad('kind_unknown');
    if (TIERS.indexOf(e.evidence_tier) < 0) bad('tier_unknown_or_missing');
    if (!e.tier_label) bad('tier_label_missing');
    if (!e.ceiling) bad('ceiling_missing');
    if (!e.threshold_ref) bad('threshold_ref_missing');
    if (e.live_write !== false) bad('live_write_not_false');
    // This registry's scope: nothing in it is promoted, public, or live.
    if (e.promotion_state !== 'none') bad('promotion_state_not_none');
    if (e.public_claim !== false) bad('public_claim_not_false');
    if (e.claim_scope !== 'bounded_family_only') bad('claim_scope_not_bounded');
    // Retention: pending must stay pending; no entry may claim it passed
    // unless the record itself says so (none currently do).
    if (e.retention_status !== 'pending') bad('retention_status_not_pending');
    // Hashes + receipts.
    var mech = e.mechanism || {}, rec = e.record || {}, links = e.receipts || {};
    if (!mech.path || !HEX64.test(mech.sha256 || '')) bad('mechanism_hash_malformed');
    if (mech.verified_current_file !== true) bad('mechanism_not_verified');
    if (!rec.path || !HEX64.test(rec.file_sha256 || '')) bad('record_hash_malformed');
    if (!HEX64.test(rec.ledger_head_hash || '')) bad('ledger_head_hash_malformed');
    if (rec.chain_recomputed_ok !== true) bad('chain_not_recomputed_ok');
    if (!Number.isInteger(rec.events) || rec.events < 1) bad('record_events_missing');
    if (links.record !== rec.path || links.mechanism !== mech.path) bad('receipt_links_mismatch');
    if (e.negative_control_rejected !== true) bad('negative_control_not_rejected');
    // Outcome must be earned by the determinations, counts must cohere.
    var b = e.baseline || {}, c = e.candidate || {};
    if (!countsOk(b.counts) || !countsOk(c.counts)) bad('counts_incoherent');
    if (e.outcome === 'acquisition') {
      if (b.determination !== 'baseline_lacked') bad('acquisition_without_baseline_lacked');
      if (c.determination !== 'candidate_acquired') bad('acquisition_without_candidate_acquired');
      if (c.counts && c.counts.wrong_pass !== 0) bad('acquisition_with_wrong_pass');
    } else if (['improvement', 'extension', 'no_gain'].indexOf(e.outcome) < 0) {
      bad('outcome_unknown');
    }
    // Tier laundering gates.
    if (e.evidence_tier === 'pilot') {
      if (!/not promotion-tier/i.test(e.ceiling || '')) bad('pilot_ceiling_missing_not_promotion');
      if (!/PILOT/.test(e.tier_label || '')) bad('pilot_label_missing');
      if (e.custody) bad('pilot_with_custody_claim');
      if (e.kind === 'promo') bad('promo_kind_not_promotion_tier');
    }
    if (e.evidence_tier === 'promotion') {
      var cu = e.custody || null;
      if (!cu) bad('promotion_custody_missing');
      else {
        if (cu.option !== 'terry_held_seed') bad('promotion_custody_option');
        if (!HEX64.test(cu.seed_commitment || '')) bad('promotion_commitment_malformed');
        if (cu.commitments_match !== true) bad('promotion_commitment_mismatch');
        if (cu.reveal_verified !== true) bad('promotion_reveal_not_verified');
        if (cu.seed_seen_by_mira !== false) bad('promotion_seed_seen_by_mira');
        if (cu.scoring_run !== true) bad('promotion_scoring_not_run');
        if ('seed' in cu) bad('promotion_seed_value_present');
      }
      if (!/PROMOTION/.test(e.tier_label || '')) bad('promotion_label_missing');
    }
    return p;
  }

  // Validate a whole registry. Fail closed: valid only if problems empty.
  function validateRegistry(reg) {
    var problems = [];
    if (!reg || typeof reg !== 'object') return { valid: false, problems: ['registry_missing'] };
    if (reg.registry_version !== REGISTRY_VERSION) problems.push('registry_version_unknown');
    if (reg.live_write !== false) problems.push('registry_live_write_not_false');
    if (reg.public_claim !== false) problems.push('registry_public_claim_not_false');
    if (reg.promotion !== 'none') problems.push('registry_promotion_not_none');
    if (!reg.ceiling) problems.push('registry_ceiling_missing');
    if (!Array.isArray(reg.entries) || reg.entries.length === 0) {
      problems.push('entries_missing');
      return { valid: false, problems: problems };
    }
    var seen = {}, byTier = { pilot: 0, promotion: 0 }, byKind = { cap: 0, compose: 0, promo: 0 };
    reg.entries.forEach(function (e) {
      if (e && seen[e.capability_id]) problems.push(e.capability_id + ':duplicate');
      if (e) seen[e.capability_id] = true;
      if (e && byTier[e.evidence_tier] != null) byTier[e.evidence_tier]++;
      if (e && byKind[e.kind] != null) byKind[e.kind]++;
      problems = problems.concat(validateEntry(e));
    });
    var s = reg.summary || {};
    if (s.total !== reg.entries.length) problems.push('summary_total_mismatch');
    if (!s.by_tier || s.by_tier.pilot !== byTier.pilot ||
        s.by_tier.promotion !== byTier.promotion) problems.push('summary_by_tier_mismatch');
    if (!s.by_kind || s.by_kind.cap !== byKind.cap ||
        s.by_kind.compose !== byKind.compose ||
        s.by_kind.promo !== byKind.promo) problems.push('summary_by_kind_mismatch');
    if (!HEX64.test(reg.registry_hash || '')) problems.push('registry_hash_malformed');
    else if (reg.registry_hash !== registryHash(reg)) problems.push('registry_hash_mismatch');
    return { valid: problems.length === 0, problems: problems,
      counts: { total: reg.entries.length, by_tier: byTier, by_kind: byKind } };
  }

  var api = { REGISTRY_VERSION: REGISTRY_VERSION, TIERS: TIERS, KINDS: KINDS,
    canonical: canonical, sha256: sha256, registryHash: registryHash,
    validateEntry: validateEntry, validateRegistry: validateRegistry,
    live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaSkillRegistry = api;
})(typeof window !== 'undefined' ? window : globalThis);
