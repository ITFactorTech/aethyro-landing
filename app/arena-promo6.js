// Arena promo6 candidate — nested grouped bundle.
// Prereg: docs/prereg-2026-12-31-arena-promo6-nested-grouped-bundle.md
// Bundle = '(A OR B) AND (C OR D) AND E AND F' (6 subclaims, 2 OR groups
// nested in a conjunction). Each subclaim routed via Promo4's frozen
// registry router. Group: Kleene OR (ANSWER iff any ANSWER, REJECT iff
// both REJECT, else ABSTAIN). Bundle: Kleene AND over groups+atoms
// (REJECT if any REJECT, ANSWER iff all ANSWER, else ABSTAIN).
// Parenthesized text not exactly this shape abstains, no delegation.
// Non-parenthesized text delegates to Promo5. No LLM/network,
// live_write=false, no capability claimed by this code.
(function (root) {
  'use strict';
  var promo4 = null, promo5 = null;
  try {
    if (typeof require !== 'undefined') {
      promo4 = require('./arena-promo4.js');
      promo5 = require('./arena-promo5.js');
    }
  } catch (e) { promo4 = null; promo5 = null; }
  if (!promo4 && root.ArenaPromo4) promo4 = root.ArenaPromo4;
  if (!promo5 && root.ArenaPromo5) promo5 = root.ArenaPromo5;

  function abstain(why) {
    return { verdict: 'ABSTAIN', kind: 'promo6_nested_grouped_bundle',
      claimed: null, computed: null, confidence: 0, abstainMeter: 100,
      steps: [{ label: 'Abstain', detail: why }],
      receipt: { verdict: 'ABSTAIN', live_write: false } };
  }
  function groupVerdict(subs) {
    var v = subs.map(function (s) { return s.verdict; });
    if (v.indexOf('ANSWER') !== -1) return 'ANSWER';
    if (v.every(function (x) { return x === 'REJECT'; })) return 'REJECT';
    return 'ABSTAIN';
  }
  function andVerdict(vs) {
    if (vs.indexOf('REJECT') !== -1) return 'REJECT';
    if (vs.every(function (x) { return x === 'ANSWER'; })) return 'ANSWER';
    return 'ABSTAIN';
  }
  function parseGroup(part) {
    if (part.charAt(0) !== '(' || part.charAt(part.length - 1) !== ')') return null;
    var inner = part.slice(1, -1).split(' OR ').map(function (s) { return s.trim(); });
    if (inner.length !== 2 || inner.some(function (s) { return s === ''; })) return null;
    return inner;
  }
  function check(text) {
    var t = String(text == null ? '' : text).trim();
    if (t.charAt(0) !== '(') {
      if (promo5) return promo5.check(text);
      return abstain('no promo5 delegate available');
    }
    var parts = t.split(' AND ').map(function (s) { return s.trim(); });
    if (parts.length !== 4) {
      return abstain('parenthesized but not exactly 2 groups + 2 atoms: fail-closed, no delegation');
    }
    var g1 = parseGroup(parts[0]), g2 = parseGroup(parts[1]);
    if (!g1 || !g2 || parts[2] === '' || parts[3] === '') {
      return abstain('groups must be exactly (X OR Y): fail-closed, no delegation');
    }
    if (!promo4 || typeof promo4.routeSubclaim !== 'function') return abstain('router unavailable: fail-closed');
    var routedGroups = [g1, g2].map(function (g) { return g.map(promo4.routeSubclaim); });
    var routedAtoms = [parts[2], parts[3]].map(promo4.routeSubclaim);
    var gv = routedGroups.map(groupVerdict);
    var verdict = andVerdict(gv.concat(routedAtoms.map(function (s) { return s.verdict; })));
    var detail = 'nested bundle (' + gv[0] + ') AND (' + gv[1] + ') AND ' +
      routedAtoms[0].verdict + ' AND ' + routedAtoms[1].verdict + ' -> ' + verdict;
    var steps = [];
    routedGroups.forEach(function (subs, gi) {
      subs.forEach(function (s, si) {
        steps.push({ label: 'Group ' + (gi + 1) + ' subclaim ' + (si + 1),
          detail: s.verdict + ' via ' + (s.family || 'no single decider') +
            ' (' + s.branch + (s.conflict ? ', conflict: ' + s.deciders.join(',') : '') + ')' });
      });
      steps.push({ label: 'Group ' + (gi + 1), detail: gv[gi] });
    });
    routedAtoms.forEach(function (s, ai) {
      steps.push({ label: 'Atom ' + (ai + 1),
        detail: s.verdict + ' via ' + (s.family || 'no single decider') + ' (' + s.branch + ')' });
    });
    steps.push({ label: 'Verdict', detail: detail + ' — Kleene AND over grouped ORs, no majority vote' });
    return { verdict: verdict, kind: 'promo6_nested_grouped_bundle',
      claimed: detail, computed: detail,
      confidence: verdict === 'ABSTAIN' ? 0 : 100,
      abstainMeter: verdict === 'ABSTAIN' ? 100 : 0, steps: steps,
      receipt: { verdict: verdict, live_write: false, group_verdicts: gv,
        atom_verdicts: routedAtoms.map(function (s) { return s.verdict; }),
        subclaim_verdicts: routedGroups.map(function (s) { return s.map(function (x) { return x.verdict; }); }),
        routed_families: routedGroups.map(function (s) { return s.map(function (x) { return x.family; }); })
          .concat([routedAtoms.map(function (s) { return s.family; })]),
        conflicts: routedGroups.map(function (s) { return s.map(function (x) { return x.conflict; }); }) } };
  }
  var api = { check: check, groupVerdict: groupVerdict, andVerdict: andVerdict,
    family: 'arena.promo6.nested_grouped_bundle', live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaPromo6 = api;
})(typeof window !== 'undefined' ? window : globalThis);
