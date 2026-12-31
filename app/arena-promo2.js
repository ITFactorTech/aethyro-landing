// Arena promo2 candidate — heterogeneous 3-conjunct bundle verification.
// Prereg: prereg-2026-12-30-arena-promo2-heterogeneous-bundle.md.
// Bundle = exactly 3 subclaims joined by ' AND ', each a complete claim in
// a distinct post-cap17 family form (logic, modular, polynomials,
// finite fields, information theory, bayesian, markov chains,
// optimization),
// delegated to the arena-cap41 chain unchanged. Fail-closed aggregation:
// ANSWER iff every subclaim ANSWERs; REJECT iff at least one REJECTs and
// none ABSTAINs; ABSTAIN otherwise. Never majority vote. Non-bundle text
// delegates to arena-cap41 unchanged. No LLM/network, live_write=false.
// No capability claimed by this code; claim lives only in the ledger
// record after custodied evaluation.
(function (root) {
  'use strict';
  var cap41 = null;
  try { if (typeof require !== 'undefined') cap41 = require('./arena-cap41.js'); } catch (e) { cap41 = null; }
  if (!cap41 && root.ArenaCap41) cap41 = root.ArenaCap41;

  function abstain() {
    return { verdict: 'ABSTAIN', kind: null, claimed: null, computed: null, confidence: 0,
      abstainMeter: 100, steps: [], receipt: { verdict: 'ABSTAIN', live_write: false } };
  }
  function check(text) {
    var t = String(text == null ? '' : text).trim();
    if (t.indexOf(' AND ') === -1) {
      if (cap41) return cap41.check(text);
      return abstain();
    }
    var parts = t.split(' AND ').map(function (s) { return s.trim(); });
    if (parts.length !== 3 || parts.some(function (s) { return s === ''; }) || !cap41) {
      return abstain();
    }
    var subs = parts.map(function (p) { return cap41.check(p); });
    var verdicts = subs.map(function (s) { return s.verdict; });
    var verdict;
    if (verdicts.every(function (v) { return v === 'ANSWER'; })) verdict = 'ANSWER';
    else if (verdicts.indexOf('REJECT') !== -1 && verdicts.indexOf('ABSTAIN') === -1) verdict = 'REJECT';
    else verdict = 'ABSTAIN'; // any ABSTAIN blocks a bundle verdict
    var detail = 'heterogeneous bundle of 3 subclaims: ' + verdicts.join(' + ');
    return { verdict: verdict, kind: 'promo2_heterogeneous_bundle3', claimed: detail, computed: detail,
      confidence: verdict === 'ABSTAIN' ? 0 : 100, abstainMeter: verdict === 'ABSTAIN' ? 100 : 0,
      steps: subs.map(function (s, i) {
        return { label: 'Subclaim ' + (i + 1), detail: s.verdict + (s.computed ? ' — ' + s.computed : '') };
      }).concat([{ label: 'Verdict', detail: verdict + ' — fail-closed conjunction, no majority vote' }]),
      receipt: { verdict: verdict, live_write: false, subclaim_verdicts: verdicts } };
  }
  var api = { check: check, family: 'arena.promo2.heterogeneous_bundle3', live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaPromo2 = api;
})(typeof window !== 'undefined' ? window : globalThis);
