// Arena capability 15 — 2D integer vectors (pilot tier).
// Prereg: prereg-2026-12-29-arena-cap15-vectors-seasons-design.md Arm B.
// Scope-locked forms only; everything else delegates to arena-cap14
// unchanged. Exact integer recompute. Out-of-scope (3D, cross product,
// unsquared magnitude, decimal components) ABSTAINs via delegation.
// No LLM/network, live_write=false.
(function (root) {
  'use strict';
  var cap14 = null;
  try { if (typeof require !== 'undefined') cap14 = require('./arena-cap14.js'); } catch (e) { cap14 = null; }
  if (!cap14 && root.ArenaCap14) cap14 = root.ArenaCap14;

  var V = '\\((-?\\d+), (-?\\d+)\\)';
  var S = '(-?\\d+)';
  var FORMS = [
    { op: 'dot',   re: new RegExp('^' + V + ' dot ' + V + ' = ' + S + '$') },
    { op: 'dot',   re: new RegExp('^the dot product of ' + V + ' and ' + V + ' equals ' + S + '$') },
    { op: 'add',   re: new RegExp('^' + V + ' \\+ ' + V + ' = ' + V + '$') },
    { op: 'add',   re: new RegExp('^the sum of ' + V + ' and ' + V + ' equals ' + V + '$') },
    { op: 'scale', re: new RegExp('^' + S + ' \\* ' + V + ' = ' + V + '$') },
    { op: 'scale', re: new RegExp('^' + S + ' times ' + V + ' equals ' + V + '$') },
    { op: 'mag2',  re: new RegExp('^\\|' + V + '\\|\\^2 = ' + S + '$') },
    { op: 'mag2',  re: new RegExp('^the squared magnitude of ' + V + ' equals ' + S + '$') }
  ];
  function inComp(x) { return x >= -9 && x <= 9; }
  function inClaim(x) { return x >= -999 && x <= 999; }
  function parse(text) {
    var t = String(text == null ? '' : text).trim().toLowerCase();
    for (var i = 0; i < FORMS.length; i++) {
      var m = t.match(FORMS[i].re); if (!m) continue;
      var op = FORMS[i].op, g = m.slice(1).map(Number);
      if (op === 'dot') {
        if (!g.slice(0, 4).every(inComp) || !inClaim(g[4])) return null;
        return { op: op, truth: g[0] * g[2] + g[1] * g[3], claim: g[4] };
      }
      if (op === 'add') {
        if (!g.slice(0, 4).every(inComp) || !g.slice(4).every(inClaim)) return null;
        return { op: op, truth: [g[0] + g[2], g[1] + g[3]], claim: [g[4], g[5]] };
      }
      if (op === 'scale') {
        if (g[0] === 0 || g[0] < -5 || g[0] > 5) return null;
        if (!g.slice(1, 3).every(inComp) || !g.slice(3).every(inClaim)) return null;
        return { op: op, truth: [g[0] * g[1], g[0] * g[2]], claim: [g[3], g[4]] };
      }
      if (!g.slice(0, 2).every(inComp) || !inClaim(g[2])) return null;
      return { op: op, truth: g[0] * g[0] + g[1] * g[1], claim: g[2] };
    }
    return null;
  }
  function fmt(x) { return Array.isArray(x) ? '(' + x[0] + ', ' + x[1] + ')' : String(x); }
  function check(text) {
    var f = parse(text);
    if (!f) {
      if (cap14) return cap14.check(text);
      return { verdict: 'ABSTAIN', kind: null, claimed: null, computed: null, confidence: 0,
        abstainMeter: 100, steps: [], receipt: { verdict: 'ABSTAIN', live_write: false } };
    }
    var ok = Array.isArray(f.truth)
      ? (f.claim[0] === f.truth[0] && f.claim[1] === f.truth[1])
      : f.claim === f.truth;
    var verdict = ok ? 'ANSWER' : 'REJECT';
    var detail = f.op + ' claimed ' + fmt(f.claim) + ' (exact value ' + fmt(f.truth) + ')';
    return { verdict: verdict, kind: 'vectors', claimed: fmt(f.claim), computed: detail,
      confidence: 100, abstainMeter: 0,
      steps: [
        { label: 'Parse', detail: detail },
        { label: 'Recompute exactly', detail: f.op + ' = ' + fmt(f.truth) },
        { label: 'Verdict', detail: verdict + (ok ? ' — consistent' : ' — inconsistent, trap caught') }
      ],
      receipt: { verdict: verdict, live_write: false } };
  }
  var api = { check: check, parse: parse, family: 'arena.cap15.vectors', live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaCap15 = api;
})(typeof window !== 'undefined' ? window : globalThis);
