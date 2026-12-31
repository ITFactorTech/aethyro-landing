// Arena promo5 candidate — disjunctive routed bundle.
// Prereg: docs/prereg-2026-12-31-arena-promo5-disjunctive-routed-bundle.md
// Bundle = 'A AND B AND C OR D AND E AND F' (6 subclaims, 2 branches).
// Each subclaim routed via Promo4's frozen registry router. Branch:
// REJECT if any REJECT, ANSWER iff all ANSWER, else ABSTAIN. Bundle:
// ANSWER iff any branch ANSWER, REJECT iff both REJECT, else ABSTAIN
// (Kleene, fail-closed, never majority). Non-bundle delegates to Promo4.
// No LLM/network, live_write=false, no capability claimed by this code.
(function (root) {
  'use strict';
  var promo4 = null;
  try { if (typeof require !== 'undefined') promo4 = require('./arena-promo4.js'); } catch (e) { promo4 = null; }
  if (!promo4 && root.ArenaPromo4) promo4 = root.ArenaPromo4;

  function abstain(why) {
    return { verdict: 'ABSTAIN', kind: 'promo5_disjunctive_routed_bundle',
      claimed: null, computed: null, confidence: 0, abstainMeter: 100,
      steps: [{ label: 'Abstain', detail: why }],
      receipt: { verdict: 'ABSTAIN', live_write: false } };
  }
  function branchVerdict(subs) {
    var v = subs.map(function (s) { return s.verdict; });
    if (v.indexOf('REJECT') !== -1) return 'REJECT';
    if (v.every(function (x) { return x === 'ANSWER'; })) return 'ANSWER';
    return 'ABSTAIN';
  }
  function check(text) {
    var t = String(text == null ? '' : text).trim();
    if (t.indexOf(' OR ') === -1) {
      if (promo4) return promo4.check(text);
      return abstain('no promo4 delegate available');
    }
    var branches = t.split(' OR ');
    if (branches.length !== 2) return abstain('bundle-shaped but not exactly 2 OR branches: fail-closed');
    var parts = branches.map(function (b) {
      return b.split(' AND ').map(function (s) { return s.trim(); });
    });
    if (parts.some(function (p) { return p.length !== 3 || p.some(function (s) { return s === ''; }); })) {
      return abstain('each branch must be exactly 3 non-empty subclaims: fail-closed, no delegation');
    }
    if (!promo4 || typeof promo4.routeSubclaim !== 'function') return abstain('router unavailable: fail-closed');
    var routed = parts.map(function (p) { return p.map(promo4.routeSubclaim); });
    var bv = routed.map(branchVerdict);
    var verdict;
    if (bv.indexOf('ANSWER') !== -1) verdict = 'ANSWER';
    else if (bv.every(function (x) { return x === 'REJECT'; })) verdict = 'REJECT';
    else verdict = 'ABSTAIN';
    var detail = 'disjunctive bundle branches: ' + bv.join(' OR ') + ' -> ' + verdict;
    var steps = [];
    routed.forEach(function (subs, bi) {
      subs.forEach(function (s, si) {
        steps.push({ label: 'Branch ' + (bi + 1) + ' subclaim ' + (si + 1),
          detail: s.verdict + ' via ' + (s.family || 'no single decider') +
            ' (' + s.branch + (s.conflict ? ', conflict: ' + s.deciders.join(',') : '') + ')' });
      });
      steps.push({ label: 'Branch ' + (bi + 1), detail: bv[bi] });
    });
    steps.push({ label: 'Verdict', detail: detail + ' — Kleene OR over routed branches, no majority vote' });
    return { verdict: verdict, kind: 'promo5_disjunctive_routed_bundle',
      claimed: detail, computed: detail,
      confidence: verdict === 'ABSTAIN' ? 0 : 100,
      abstainMeter: verdict === 'ABSTAIN' ? 100 : 0, steps: steps,
      receipt: { verdict: verdict, live_write: false, branch_verdicts: bv,
        subclaim_verdicts: routed.map(function (s) { return s.map(function (x) { return x.verdict; }); }),
        routed_families: routed.map(function (s) { return s.map(function (x) { return x.family; }); }),
        conflicts: routed.map(function (s) { return s.map(function (x) { return x.conflict; }); }) } };
  }
  var api = { check: check, branchVerdict: branchVerdict,
    family: 'arena.promo5.disjunctive_routed_bundle', live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaPromo5 = api;
})(typeof window !== 'undefined' ? window : globalThis);
