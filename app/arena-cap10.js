// Arena capability 10 — arithmetic/geometric sequences (pilot tier).
// Prereg: prereg-2026-12-29-arena-custody-rehearsal-cap10-sequences.md Arm B.
// Scope-locked forms only; everything else delegates to arena-cap9
// unchanged. Exact integer recompute; out-of-scope (ratio 1, negative
// difference, N out of bounds, Fibonacci) ABSTAINs via delegation.
// No LLM/network, live_write=false.
(function (root) {
  'use strict';
  var cap9 = null;
  try { if (typeof require !== 'undefined') cap9 = require('./arena-cap9.js'); } catch (e) { cap9 = null; }
  if (!cap9 && root.ArenaCap9) cap9 = root.ArenaCap9;

  var FORMS = [
    { kind: 'arith_term', re: /^arithmetic sequence first (\d{1,3}) difference (\d{1,3}) term (\d{1,3}) = (\d{1,12})$/ },
    { kind: 'geo_term', re: /^geometric sequence first (\d{1,3}) ratio (\d{1,3}) term (\d{1,3}) = (\d{1,12})$/ },
    { kind: 'arith_sum', re: /^arithmetic sum first (\d{1,3}) difference (\d{1,3}) terms (\d{1,3}) = (\d{1,12})$/ },
    { kind: 'geo_sum', re: /^geometric sum first (\d{1,3}) ratio (\d{1,3}) terms (\d{1,3}) = (\d{1,12})$/ },
    { kind: 'arith_term', re: /^term (\d{1,3}) of arithmetic sequence starting (\d{1,3}) difference (\d{1,3}) equals (\d{1,12})$/, t1: true },
    { kind: 'geo_term', re: /^term (\d{1,3}) of geometric sequence starting (\d{1,3}) ratio (\d{1,3}) equals (\d{1,12})$/, t1: true },
    { kind: 'arith_sum', re: /^sum of first (\d{1,3}) terms of arithmetic sequence starting (\d{1,3}) difference (\d{1,3}) equals (\d{1,12})$/, t1: true },
    { kind: 'geo_sum', re: /^sum of first (\d{1,3}) terms of geometric sequence starting (\d{1,3}) ratio (\d{1,3}) equals (\d{1,12})$/, t1: true }
  ];
  function parse(text) {
    var t = String(text == null ? '' : text).trim().toLowerCase();
    for (var i = 0; i < FORMS.length; i++) {
      var m = t.match(FORMS[i].re); if (!m) continue;
      var a, x, n, claim = +m[4];
      if (FORMS[i].t1) { n = +m[1]; a = +m[2]; x = +m[3]; }
      else { a = +m[1]; x = +m[2]; n = +m[3]; }
      var kind = FORMS[i].kind;
      if (a < 1 || a > 20) return null;
      if (kind.indexOf('arith') === 0) { if (x < 1 || x > 15) return null; }
      else if (x < 2 || x > 5) return null;
      if (kind.indexOf('_sum') > 0) { if (n < 1 || n > 10) return null; }
      else if (n < 1 || n > 12) return null;
      if (claim < 0 || claim > 999999999999) return null;
      return { kind: kind, a: a, x: x, n: n, claim: claim };
    }
    return null;
  }
  function truth(f) {
    if (f.kind === 'arith_term') return f.a + (f.n - 1) * f.x;
    if (f.kind === 'arith_sum') return f.n * (2 * f.a + (f.n - 1) * f.x) / 2;
    if (f.kind === 'geo_term') return f.a * Math.pow(f.x, f.n - 1);
    return f.a * (Math.pow(f.x, f.n) - 1) / (f.x - 1);
  }
  function check(text) {
    var f = parse(text);
    if (!f) {
      if (cap9) return cap9.check(text);
      return { verdict: 'ABSTAIN', kind: null, claimed: null, computed: null, confidence: 0,
        abstainMeter: 100, steps: [], receipt: { verdict: 'ABSTAIN', live_write: false } };
    }
    var tr = truth(f);
    var ok = f.claim === tr;
    var verdict = ok ? 'ANSWER' : 'REJECT';
    var detail = f.kind + ' a=' + f.a + ' x=' + f.x + ' n=' + f.n +
      ' truth ' + tr + ' vs claimed ' + f.claim;
    return { verdict: verdict, kind: 'sequences', claimed: String(f.claim), computed: detail,
      confidence: 100, abstainMeter: 0,
      steps: [
        { label: 'Parse', detail: detail },
        { label: 'Recompute exactly', detail: 'truth = ' + tr },
        { label: 'Verdict', detail: verdict + (ok ? ' — consistent' : ' — inconsistent, trap caught') }
      ],
      receipt: { verdict: verdict, live_write: false } };
  }
  var api = { check: check, parse: parse, family: 'arena.cap10.sequences', live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaCap10 = api;
})(typeof window !== 'undefined' ? window : globalThis);
