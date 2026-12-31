// Arena capability 16 — complex numbers, rectangular form (pilot tier).
// Prereg: prereg-2026-12-29-arena-cap16-complex-numbers-adversarial-council-design.md Arm B.
// Scope-locked forms only; everything else delegates to arena-cap15
// unchanged. Exact integer recompute. Out-of-scope (division, polar,
// roots, decimal components, bare forms) ABSTAINs via delegation.
// No LLM/network, live_write=false.
(function (root) {
  'use strict';
  var cap15 = null;
  try { if (typeof require !== 'undefined') cap15 = require('./arena-cap15.js'); } catch (e) { cap15 = null; }
  if (!cap15 && root.ArenaCap15) cap15 = root.ArenaCap15;

  // Canonical complex literal: (a + bi) / (a - bi), b absolute value.
  var Z = '\\((-?\\d+) ([+-]) (\\d+)i\\)';
  var S = '(-?\\d+)';
  var FORMS = [
    { op: 'add',  re: new RegExp('^' + Z + ' \\+ ' + Z + ' = ' + Z + '$') },
    { op: 'add',  re: new RegExp('^the sum of ' + Z + ' and ' + Z + ' equals ' + Z + '$') },
    { op: 'mul',  re: new RegExp('^' + Z + ' \\* ' + Z + ' = ' + Z + '$') },
    { op: 'mul',  re: new RegExp('^the product of ' + Z + ' and ' + Z + ' equals ' + Z + '$') },
    { op: 'conj', re: new RegExp('^conj' + Z + ' = ' + Z + '$') },
    { op: 'conj', re: new RegExp('^the conjugate of ' + Z + ' equals ' + Z + '$') },
    { op: 'mod2', re: new RegExp('^\\|' + Z + '\\|\\^2 = ' + S + '$') },
    { op: 'mod2', re: new RegExp('^the squared modulus of ' + Z + ' equals ' + S + '$') }
  ];
  function inComp(x) { return x >= -9 && x <= 9; }
  function inClaim(x) { return x >= -999 && x <= 999; }
  // Groups come in triples (real, sign, imagAbs) per literal, plus an
  // optional trailing scalar claim for mod2.
  function lit(g, i) { return [Number(g[i]), (g[i + 1] === '-' ? -1 : 1) * Number(g[i + 2])]; }
  function parse(text) {
    var t = String(text == null ? '' : text).trim().toLowerCase();
    for (var i = 0; i < FORMS.length; i++) {
      var m = t.match(FORMS[i].re); if (!m) continue;
      var op = FORMS[i].op, g = m.slice(1);
      var z1 = lit(g, 0);
      if (!z1.every(inComp)) return null;
      if (op === 'add' || op === 'mul') {
        var z2 = lit(g, 3), claim = lit(g, 6);
        if (!z2.every(inComp) || !claim.every(inClaim)) return null;
        var truth = op === 'add'
          ? [z1[0] + z2[0], z1[1] + z2[1]]
          : [z1[0] * z2[0] - z1[1] * z2[1], z1[0] * z2[1] + z1[1] * z2[0]];
        return { op: op, truth: truth, claim: claim };
      }
      if (op === 'conj') {
        var cclaim = lit(g, 3);
        if (!cclaim.every(inClaim)) return null;
        return { op: op, truth: [z1[0], -z1[1]], claim: cclaim };
      }
      var sclaim = Number(g[3]);
      if (!inClaim(sclaim)) return null;
      return { op: op, truth: z1[0] * z1[0] + z1[1] * z1[1], claim: sclaim };
    }
    return null;
  }
  function fmt(x) {
    if (!Array.isArray(x)) return String(x);
    return '(' + x[0] + ' ' + (x[1] < 0 ? '-' : '+') + ' ' + Math.abs(x[1]) + 'i)';
  }
  function check(text) {
    var f = parse(text);
    if (!f) {
      if (cap15) return cap15.check(text);
      return { verdict: 'ABSTAIN', kind: null, claimed: null, computed: null, confidence: 0,
        abstainMeter: 100, steps: [], receipt: { verdict: 'ABSTAIN', live_write: false } };
    }
    var ok = Array.isArray(f.truth)
      ? (f.claim[0] === f.truth[0] && f.claim[1] === f.truth[1])
      : f.claim === f.truth;
    var verdict = ok ? 'ANSWER' : 'REJECT';
    var detail = f.op + ' claimed ' + fmt(f.claim) + ' (exact value ' + fmt(f.truth) + ')';
    return { verdict: verdict, kind: 'complex_numbers', claimed: fmt(f.claim), computed: detail,
      confidence: 100, abstainMeter: 0,
      steps: [
        { label: 'Parse', detail: detail },
        { label: 'Recompute exactly', detail: f.op + ' = ' + fmt(f.truth) },
        { label: 'Verdict', detail: verdict + (ok ? ' — consistent' : ' — inconsistent, trap caught') }
      ],
      receipt: { verdict: verdict, live_write: false } };
  }
  var api = { check: check, parse: parse, family: 'arena.cap16.complex_numbers', live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaCap16 = api;
})(typeof window !== 'undefined' ? window : globalThis);
