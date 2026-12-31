// Arena promo3 candidate — learned dependent induction.
// Prereg: docs/prereg-2026-12-30-arena-promo3-learned-dependent-induction.md
// Task: examples define two unknown affine rules modulo a prime p,
//   f(x) = (a*x + b) mod p,  g(y) = (c*y + d) mod p,
// with a,b,c,d NOT given. The candidate must induce (a,b) and (c,d)
// from the examples (parameter induction, verified against every
// example), then evaluate the DEPENDENT composition g(f(x_q)) at a
// query x_q that appears in no f-example, whose intermediate f(x_q)
// appears in no g-example — neither stage is a lookup.
// Fail-closed: inconsistent examples, underdetermined rules (fewer
// than 2 distinct inputs), non-prime modulus, a=0 or c=0, or any
// partial parse => ABSTAIN. Promo3-shaped text never delegates.
// Non-promo3 text delegates to arena-promo2 unchanged (superset).
// No LLM/network, live_write=false. No capability claimed by this
// code; any claim lives only in a ledger record after custodied
// evaluation under a Terry-held seed.
(function (root) {
  'use strict';
  var promo2 = null;
  try { if (typeof require !== 'undefined') promo2 = require('./arena-promo2.js'); } catch (e) { promo2 = null; }
  if (!promo2 && root.ArenaPromo2) promo2 = root.ArenaPromo2;

  function abstain(why) {
    return { verdict: 'ABSTAIN', kind: 'promo3_learned_dependent_induction',
      claimed: null, computed: null, confidence: 0, abstainMeter: 100,
      steps: [{ label: 'Abstain', detail: why || 'underdetermined or inconsistent induction' }],
      receipt: { verdict: 'ABSTAIN', live_write: false } };
  }
  function mod(n, p) { return ((n % p) + p) % p; }
  function isPrime(p) {
    if (!Number.isInteger(p) || p < 5 || p > 10007) return false;
    for (var d = 2; d * d <= p; d++) if (p % d === 0) return false;
    return true;
  }
  function invMod(a, p) { // extended Euclid; null if not invertible
    var t = 0, nt = 1, r = p, nr = mod(a, p);
    while (nr !== 0) {
      var q = Math.floor(r / nr);
      var tt = t - q * nt; t = nt; nt = tt;
      var tr = r - q * nr; r = nr; nr = tr;
    }
    if (r !== 1) return null;
    return mod(t, p);
  }
  // Induce (slope, intercept) from examples [[x,y],...] mod p.
  // Returns null (=> ABSTAIN) unless uniquely determined AND every
  // example is exactly consistent with the induced rule.
  function induce(examples, p) {
    if (!examples || examples.length < 2) return null;
    var seen = {};
    for (var i = 0; i < examples.length; i++) {
      var x = examples[i][0], y = examples[i][1];
      if (!Number.isInteger(x) || !Number.isInteger(y)) return null;
      if (x < 0 || x >= p || y < 0 || y >= p) return null;
      if (seen[x] !== undefined && seen[x] !== y) return null; // inconsistent
      seen[x] = y;
    }
    var xs = Object.keys(seen).map(Number);
    if (xs.length < 2) return null; // underdetermined
    var x1 = xs[0], x2 = xs[1];
    var dxInv = invMod(x2 - x1, p);
    if (dxInv === null) return null;
    var slope = mod((seen[x2] - seen[x1]) * dxInv, p);
    if (slope === 0) return null; // degenerate constant rule: out of family
    var intercept = mod(seen[x1] - slope * x1, p);
    for (var j = 0; j < xs.length; j++) {
      if (mod(slope * xs[j] + intercept, p) !== seen[xs[j]]) return null;
    }
    return { slope: slope, intercept: intercept };
  }

  var T0 = /^mod (\d+): f\((\d+)\)=(\d+), f\((\d+)\)=(\d+), f\((\d+)\)=(\d+); g\((\d+)\)=(\d+), g\((\d+)\)=(\d+), g\((\d+)\)=(\d+); claim g\(f\((\d+)\)\)=(\d+)$/;
  var T1 = /^Working modulo (\d+), rule F maps (\d+) to (\d+), (\d+) to (\d+), (\d+) to (\d+); rule G maps (\d+) to (\d+), (\d+) to (\d+), (\d+) to (\d+); claim: applying F then G to (\d+) gives (\d+)\.$/;

  function parse(t) {
    var m = T0.exec(t) || T1.exec(t);
    if (!m) return null;
    var n = m.slice(1).map(Number);
    return { p: n[0],
      fEx: [[n[1], n[2]], [n[3], n[4]], [n[5], n[6]]],
      gEx: [[n[7], n[8]], [n[9], n[10]], [n[11], n[12]]],
      xq: n[13], claim: n[14] };
  }
  function looksPromo3(t) {
    return /^mod \d+: f\(/.test(t) || /^Working modulo \d+, rule F maps /.test(t);
  }

  function check(text) {
    var t = String(text == null ? '' : text).trim();
    if (!looksPromo3(t)) {
      if (promo2) return promo2.check(text);
      return abstain('no promo2 delegate available');
    }
    var parsed = parse(t);
    if (!parsed) return abstain('promo3-shaped but unparseable: fail-closed, no delegation');
    var p = parsed.p;
    if (!isPrime(p)) return abstain('modulus not prime in family range');
    if (parsed.xq < 0 || parsed.xq >= p || parsed.claim < 0 || parsed.claim >= p) {
      return abstain('query or claim out of range');
    }
    var f = induce(parsed.fEx, p);
    if (!f) return abstain('f not uniquely induced from examples');
    var g = induce(parsed.gEx, p);
    if (!g) return abstain('g not uniquely induced from examples');
    var mid = mod(f.slope * parsed.xq + f.intercept, p);
    var computed = mod(g.slope * mid + g.intercept, p);
    var verdict = computed === parsed.claim ? 'ANSWER' : 'REJECT';
    var detail = 'g(f(' + parsed.xq + ')) = ' + computed + ' mod ' + p +
      ' (induced f slope/intercept and g slope/intercept from examples; values withheld from receipt steps)';
    return { verdict: verdict, kind: 'promo3_learned_dependent_induction',
      claimed: 'g(f(' + parsed.xq + ')) = ' + parsed.claim + ' mod ' + p,
      computed: detail, confidence: 100, abstainMeter: 0,
      steps: [
        { label: 'Induce f', detail: 'affine rule induced from 3 examples, all consistent' },
        { label: 'Induce g', detail: 'affine rule induced from 3 examples, all consistent' },
        { label: 'Dependent composition', detail: detail },
        { label: 'Verdict', detail: verdict },
      ],
      receipt: { verdict: verdict, live_write: false } };
  }
  var api = { check: check, family: 'arena.promo3.learned_dependent_induction', live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaPromo3 = api;
})(typeof window !== 'undefined' ? window : globalThis);
