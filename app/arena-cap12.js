// Arena capability 12 — combinatorics (pilot tier).
// Prereg: prereg-2026-12-29-arena-cap12-combinatorics-village-design.md Arm B.
// Scope-locked forms only; everything else delegates to arena-cap11
// unchanged. Exact BigInt recompute; claim compared as BigInt, never float.
// Out-of-scope (n>15, r>n, decimal/negative) ABSTAINs via delegation.
// No LLM/network, live_write=false.
(function (root) {
  'use strict';
  var cap11 = null;
  try { if (typeof require !== 'undefined') cap11 = require('./arena-cap11.js'); } catch (e) { cap11 = null; }
  if (!cap11 && root.ArenaCap11) cap11 = root.ArenaCap11;

  var FORMS = [
    { re: /^(\d{1,2})! = (\d{1,16})$/, kind: 'factorial' },
    { re: /^p\((\d{1,2}), (\d{1,2})\) = (\d{1,16})$/, kind: 'permutation' },
    { re: /^c\((\d{1,2}), (\d{1,2})\) = (\d{1,16})$/, kind: 'combination' },
    { re: /^factorial of (\d{1,2}) equals (\d{1,16})$/, kind: 'factorial', t1: true },
    { re: /^permutations of (\d{1,2}) taken (\d{1,2}) at a time equals (\d{1,16})$/, kind: 'permutation', t1: true },
    { re: /^the number of ways to choose (\d{1,2}) from (\d{1,2}) equals (\d{1,16})$/, kind: 'combination', t1: true, swapped: true }
  ];
  function parse(text) {
    var t = String(text == null ? '' : text).trim().toLowerCase();
    for (var i = 0; i < FORMS.length; i++) {
      var m = t.match(FORMS[i].re); if (!m) continue;
      var kind = FORMS[i].kind, n, r, claim;
      if (kind === 'factorial') { n = +m[1]; r = 0; claim = m[2]; }
      else if (FORMS[i].swapped) { r = +m[1]; n = +m[2]; claim = m[3]; }
      else { n = +m[1]; r = +m[2]; claim = m[3]; }
      if (n < 0 || n > 15) return null;
      if (r < 0 || r > n) return null;
      if (BigInt(claim) > 1000000000000000n) return null;
      return { kind: kind, n: n, r: r, claim: claim };
    }
    return null;
  }
  function fact(n) { var f = 1n; for (var i = 2n; i <= BigInt(n); i++) f *= i; return f; }
  function trueValue(f) {
    if (f.kind === 'factorial') return fact(f.n);
    if (f.kind === 'permutation') return fact(f.n) / fact(f.n - f.r);
    return fact(f.n) / (fact(f.r) * fact(f.n - f.r));
  }
  function check(text) {
    var f = parse(text);
    if (!f) {
      if (cap11) return cap11.check(text);
      return { verdict: 'ABSTAIN', kind: null, claimed: null, computed: null, confidence: 0,
        abstainMeter: 100, steps: [], receipt: { verdict: 'ABSTAIN', live_write: false } };
    }
    var truth = trueValue(f);
    var ok = BigInt(f.claim) === truth;
    var verdict = ok ? 'ANSWER' : 'REJECT';
    var label = f.kind === 'factorial' ? f.n + '!'
      : (f.kind === 'permutation' ? 'P' : 'C') + '(' + f.n + ', ' + f.r + ')';
    var detail = label + ' claimed ' + f.claim + ' (exact value ' + truth.toString() + ')';
    return { verdict: verdict, kind: 'combinatorics', claimed: f.claim, computed: detail,
      confidence: 100, abstainMeter: 0,
      steps: [
        { label: 'Parse', detail: detail },
        { label: 'Recompute exactly', detail: label + ' = ' + truth.toString() },
        { label: 'Verdict', detail: verdict + (ok ? ' — consistent' : ' — inconsistent, trap caught') }
      ],
      receipt: { verdict: verdict, live_write: false } };
  }
  var api = { check: check, parse: parse, family: 'arena.cap12.combinatorics', live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaCap12 = api;
})(typeof window !== 'undefined' ? window : globalThis);
