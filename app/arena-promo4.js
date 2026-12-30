// Arena promo4 candidate — routed composed bundle.
// Prereg: prereg-2026-12-30-arena-promo4-routed-composed-bundle.md
// Bundle = exactly 4 subclaims joined by ' AND ' (generator: exactly 1
// promo3 learned-dependent-induction subclaim + 3 distinct distant
// cap-family subclaims, positions sampled). Each subclaim is ROUTED
// through the embedded registry (cap1..cap41, compose1..compose5,
// promo3): a module is a decider iff check() returns ANSWER/REJECT
// with a kind it owns (delegation verdicts carry the downstream
// family's kind and do not count). Router rule v2, same as the router
// shadow: 0 deciders -> subclaim ABSTAIN; exactly 1 -> its verdict;
// >1 deciders -> subclaim ABSTAIN + conflict flag, always (no
// specificity-gap, no unanimous-agree resolution). Fail-closed
// aggregation: ANSWER iff every subclaim ANSWERs; REJECT iff at least
// one REJECTs and none ABSTAINs; ABSTAIN otherwise. Never majority
// vote. Bundle-shaped text with other than exactly 4 parts ABSTAINs
// and never delegates. Non-bundle text delegates to arena-promo3
// unchanged (superset). No LLM/network, live_write=false. No
// capability claimed by this code; any claim lives only in a ledger
// record after custodied evaluation under a Terry-held seed.
(function (root) {
  'use strict';

  // Verdict-kind ownership (from router shadow registry, frozen):
  // exact kind, or prefix_ + subkind.
  var KIND_EXACT = {
    cap1: 'two_step_percent', cap2: 'fraction_arithmetic',
    cap3: 'exponentiation', cap4: 'unit_conversion',
    cap5: 'linear_equation', cap6: 'ratio_proportion', cap7: 'geometry',
    cap8: 'probability', cap9: 'statistics', cap10: 'sequences',
    cap11: 'logarithms', cap12: 'combinatorics', cap13: 'matrices',
    cap14: 'trigonometry_exact', cap15: 'vectors',
    cap16: 'complex_numbers', cap17: 'sets', cap18: 'propositional_logic',
    cap19: 'number_theory', cap20: 'linear_inequality',
    compose1: 'composition_bundle', compose2: 'composition_chained_result',
    compose3: 'composition_branching_join',
    compose4: 'composition_nested_fork_join',
    compose5: 'composition_double_nested_fork_join',
    promo3: 'promo3_learned_dependent_induction',
  };
  var KIND_PREFIX = {
    cap21: 'modular_', cap22: 'polynomial_', cap23: 'limit_',
    cap24: 'integral_', cap25: 'diffeq_', cap26: 'linalg_',
    cap27: 'graph_', cap28: 'formal_', cap29: 'algo_', cap30: 'ds_',
    cap31: 'bool_', cap32: 'bin_', cap33: 'ff_', cap34: 'crypto_',
    cap35: 'coding_', cap36: 'infotheory_', cap37: 'probdist_',
    cap38: 'bayes_', cap39: 'markov_', cap40: 'game_',
    cap41: 'optimization_',
  };
  // Registry: 47 routed modules (cap1..41, compose1..5, promo3).
  var REGISTRY = [];
  for (var n = 1; n <= 41; n++) {
    REGISTRY.push({ family_id: 'cap' + n, module: 'arena-cap' + n + '.js',
      global: 'ArenaCap' + n });
  }
  REGISTRY.push({ family_id: 'compose1', module: 'arena-compose.js', global: 'ArenaCompose' });
  for (var c = 2; c <= 5; c++) {
    REGISTRY.push({ family_id: 'compose' + c, module: 'arena-compose' + c + '.js',
      global: 'ArenaCompose' + c });
  }
  REGISTRY.push({ family_id: 'promo3', module: 'arena-promo3.js', global: 'ArenaPromo3' });
  REGISTRY.forEach(function (e) {
    e.kind_exact = KIND_EXACT[e.family_id] || null;
    e.kind_prefix = KIND_PREFIX[e.family_id] || null;
  });

  function loadModule(entry) {
    var mod = null;
    try {
      if (typeof require !== 'undefined') mod = require('./' + entry.module);
    } catch (e) { mod = null; }
    if (!mod && root[entry.global]) mod = root[entry.global];
    return mod;
  }
  var modules = null; // lazy: loaded on first routed check
  function loadAll() {
    if (modules) return modules;
    modules = REGISTRY.map(function (entry) {
      return { entry: entry, mod: loadModule(entry) };
    });
    return modules;
  }
  var promo3 = null;
  try { if (typeof require !== 'undefined') promo3 = require('./arena-promo3.js'); } catch (e) { promo3 = null; }
  if (!promo3 && root.ArenaPromo3) promo3 = root.ArenaPromo3;

  function ownsKind(entry, kind) {
    if (!kind) return false;
    if (entry.kind_exact) return kind === entry.kind_exact;
    if (entry.kind_prefix) return kind.indexOf(entry.kind_prefix) === 0;
    return false;
  }

  // Route one subclaim through the registry. Fail-closed: a module
  // that throws, is missing, or returns a malformed verdict is simply
  // not a decider; 0 or >1 deciders ABSTAIN.
  function routeSubclaim(text) {
    var deciders = [];
    var all = loadAll();
    for (var i = 0; i < all.length; i++) {
      var mod = all[i].mod;
      if (!mod || typeof mod.check !== 'function') continue;
      var r = null;
      try { r = mod.check(text); } catch (e) { r = null; }
      if (r && (r.verdict === 'ANSWER' || r.verdict === 'REJECT') &&
          ownsKind(all[i].entry, r.kind)) {
        deciders.push({ family: all[i].entry.family_id, verdict: r.verdict,
          kind: r.kind, computed: r.computed || null });
      }
    }
    if (deciders.length === 0) {
      return { verdict: 'ABSTAIN', branch: 'zero_decider', conflict: false,
        family: null, deciders: [] };
    }
    if (deciders.length === 1) {
      return { verdict: deciders[0].verdict, branch: 'single_decider',
        conflict: false, family: deciders[0].family,
        kind: deciders[0].kind, computed: deciders[0].computed,
        deciders: deciders.map(function (d) { return d.family; }) };
    }
    return { verdict: 'ABSTAIN', branch: 'multi_match_abstain', conflict: true,
      family: null,
      deciders: deciders.map(function (d) { return d.family; }) };
  }

  function abstain(why) {
    return { verdict: 'ABSTAIN', kind: 'promo4_routed_composed_bundle',
      claimed: null, computed: null, confidence: 0, abstainMeter: 100,
      steps: [{ label: 'Abstain', detail: why || 'fail-closed abstention' }],
      receipt: { verdict: 'ABSTAIN', live_write: false } };
  }

  function check(text) {
    var t = String(text == null ? '' : text).trim();
    if (t.indexOf(' AND ') === -1) {
      if (promo3) return promo3.check(text);
      return abstain('no promo3 delegate available');
    }
    var parts = t.split(' AND ').map(function (s) { return s.trim(); });
    if (parts.length !== 4 || parts.some(function (s) { return s === ''; })) {
      return abstain('bundle-shaped but not exactly 4 non-empty subclaims: fail-closed, no delegation');
    }
    var subs = parts.map(routeSubclaim);
    var verdicts = subs.map(function (s) { return s.verdict; });
    var verdict;
    if (verdicts.every(function (v) { return v === 'ANSWER'; })) verdict = 'ANSWER';
    else if (verdicts.indexOf('REJECT') !== -1 && verdicts.indexOf('ABSTAIN') === -1) verdict = 'REJECT';
    else verdict = 'ABSTAIN'; // any ABSTAIN (incl. multi-match) blocks a bundle verdict
    var detail = 'routed bundle of 4 subclaims: ' + subs.map(function (s) {
      return (s.family || s.branch) + '=' + s.verdict;
    }).join(' + ');
    return { verdict: verdict, kind: 'promo4_routed_composed_bundle',
      claimed: detail, computed: detail,
      confidence: verdict === 'ABSTAIN' ? 0 : 100,
      abstainMeter: verdict === 'ABSTAIN' ? 100 : 0,
      steps: subs.map(function (s, i) {
        return { label: 'Subclaim ' + (i + 1),
          detail: s.verdict + ' via ' + (s.family || 'no single decider') +
            ' (' + s.branch + (s.conflict ? ', conflict: ' + s.deciders.join(',') : '') + ')' +
            (s.computed ? ' — ' + s.computed : '') };
      }).concat([{ label: 'Verdict',
        detail: verdict + ' — fail-closed conjunction over routed subclaims, no majority vote' }]),
      receipt: { verdict: verdict, live_write: false,
        subclaim_verdicts: verdicts,
        routed_families: subs.map(function (s) { return s.family; }),
        branches: subs.map(function (s) { return s.branch; }),
        conflicts: subs.map(function (s) { return s.conflict; }) } };
  }

  var api = { check: check, routeSubclaim: routeSubclaim,
    registry: REGISTRY.map(function (e) {
      return { family_id: e.family_id, module: 'app/' + e.module,
        kind_exact: e.kind_exact, kind_prefix: e.kind_prefix };
    }),
    family: 'arena.promo4.routed_composed_bundle', live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaPromo4 = api;
})(typeof window !== 'undefined' ? window : globalThis);
