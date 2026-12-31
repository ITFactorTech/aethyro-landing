// Arena composition — multi-capability conjunctive bundle verification
// (pilot tier). Prereg: prereg-2026-12-29-arena-cap17-sets-composition.md
// Arm B. Bundle = 2-3 subclaims joined by ' AND ', each a complete claim
// in an existing family form, delegated to the cap17 chain unchanged.
// Fail-closed aggregation: ANSWER iff every subclaim ANSWERs; REJECT iff
// at least one REJECTs and none ABSTAINs (one verified-false conjunct
// falsifies the conjunction); ABSTAIN otherwise. Never majority vote.
// Non-bundle text delegates to cap17. No LLM/network, live_write=false.
(function (root) {
  'use strict';
  var cap17 = null;
  try { if (typeof require !== 'undefined') cap17 = require('./arena-cap17.js'); } catch (e) { cap17 = null; }
  if (!cap17 && root.ArenaCap17) cap17 = root.ArenaCap17;

  function abstain() {
    return { verdict: 'ABSTAIN', kind: null, claimed: null, computed: null, confidence: 0,
      abstainMeter: 100, steps: [], receipt: { verdict: 'ABSTAIN', live_write: false } };
  }
  function check(text) {
    var t = String(text == null ? '' : text).trim();
    if (t.indexOf(' AND ') === -1) {
      if (cap17) return cap17.check(text);
      return abstain();
    }
    var parts = t.split(' AND ').map(function (s) { return s.trim(); });
    if (parts.length < 2 || parts.length > 3 || parts.some(function (s) { return s === ''; }) || !cap17) {
      return abstain();
    }
    var subs = parts.map(function (p) { return cap17.check(p); });
    var verdicts = subs.map(function (s) { return s.verdict; });
    var verdict;
    if (verdicts.every(function (v) { return v === 'ANSWER'; })) verdict = 'ANSWER';
    else if (verdicts.indexOf('REJECT') !== -1 && verdicts.indexOf('ABSTAIN') === -1) verdict = 'REJECT';
    else verdict = 'ABSTAIN'; // prereg literal: any ABSTAIN blocks a bundle verdict
    var detail = 'bundle of ' + parts.length + ' subclaims: ' + verdicts.join(' + ');
    return { verdict: verdict, kind: 'composition_bundle', claimed: detail, computed: detail,
      confidence: verdict === 'ABSTAIN' ? 0 : 100, abstainMeter: verdict === 'ABSTAIN' ? 100 : 0,
      steps: subs.map(function (s, i) {
        return { label: 'Subclaim ' + (i + 1), detail: s.verdict + (s.computed ? ' — ' + s.computed : '') };
      }).concat([{ label: 'Verdict', detail: verdict + ' — fail-closed conjunction, no majority vote' }]),
      receipt: { verdict: verdict, live_write: false, subclaim_verdicts: verdicts } };
  }
  var api = { check: check, family: 'arena.compose.bundle2_3', live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaCompose = api;
})(typeof window !== 'undefined' ? window : globalThis);
