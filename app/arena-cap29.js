// Arena capability 29 — algorithms complexity (pilot tier).
// Prereg: prereg-2026-12-29-arena-cap29-algorithms-complexity-proof-cards.md Arm A.
// Six bounded shapes, exact recompute; canonical claim or REJECT.
// Else delegates arena-cap28. live_write=false.
(function (root) {
  'use strict';
  var cap28 = null;
  try { if (typeof require !== 'undefined') cap28 = require('./arena-cap28.js'); } catch (e) { cap28 = null; }
  if (!cap28 && root.ArenaCap28) cap28 = root.ArenaCap28;

  var CLASSES = ['1', 'log n', 'n', 'n log n', 'n^2', 'n^3', '2^n'];
  var MASTER_G = ['1', 'log n', 'n', 'n log n', 'n^2', 'n^2 log n', 'n^3'];

  function parse(text) {
    var t = String(text == null ? '' : text).trim(), m;
    m = t.match(/^(?:the )?time complexity of (.+?) is O\((.+?)\)$/);
    if (m) return { kind: 'bigo', expr: m[1], claim: m[2] };
    m = t.match(/^(?:the )?recurrence T\(n\) = (\d+)T\(n\/(\d+)\) \+ (\S+) solves to Theta\((.+?)\)$/);
    if (m) return { kind: 'master', a: +m[1], b: +m[2], f: m[3], claim: m[4] };
    m = t.match(/^nested loops for i in 1\.\.n for j in 1\.\.(i\*i|i|n) iterations at n = (\d+) equals (-?\d+)$/) ||
        t.match(/^the nested loops for i in 1\.\.n for j in 1\.\.(i\*i|i|n) run (-?\d+) iterations at n = (\d+)$/);
    if (m) {
      // T0 groups: bound,N,K ; T1 groups: bound,K,N
      var t1 = t.indexOf('the nested') === 0;
      return { kind: 'loops', bound: m[1], N: +(t1 ? m[3] : m[2]), claim: t1 ? m[2] : m[3] };
    }
    m = t.match(/^worst-case binary search comparisons for n = (\d+) equals (-?\d+)$/) ||
        t.match(/^binary search on (\d+) elements needs at most (-?\d+) comparisons in the worst case$/);
    if (m) return { kind: 'binary', N: +m[1], claim: m[2] };
    m = t.match(/^bubble sort comparisons for n = (\d+) equals (-?\d+)$/) ||
        t.match(/^bubble sort on (\d+) elements makes (-?\d+) comparisons$/);
    if (m) return { kind: 'bubble', N: +m[1], claim: m[2] };
    m = t.match(/^(?:the )?recurrence T\(n\) = T\(n-1\) \+ (\d+) with T\(0\) = (\d+) gives T\((\d+)\) (?:=|equal to) (-?\d+)$/);
    if (m) return { kind: 'linrec', c: +m[1], t0: +m[2], N: +m[3], claim: m[4] };
    return null;
  }

  function solve(f) {
    if (f.kind === 'bigo') {
      if (CLASSES.indexOf(f.claim) < 0) return null;
      var terms = f.expr.split(' + ');
      if (terms.length < 2 || terms.length > 4) return null;
      var seen = {}, best = -1;
      for (var i = 0; i < terms.length; i++) {
        var cls;
        if (/^[1-9]$/.test(terms[i])) cls = '1'; // bare constant
        else {
          var m = terms[i].match(/^(?:[2-9])?(log n|n log n|n\^2|n\^3|2\^n|n)$/);
          if (!m) return null;
          cls = m[1];
        }
        if (seen[cls]) return null;
        seen[cls] = true;
        best = Math.max(best, CLASSES.indexOf(cls));
      }
      return CLASSES[best];
    }
    if (f.kind === 'master') {
      if (MASTER_G.indexOf(f.claim) < 0) return null;
      if (f.a < 1 || f.a > 64 || f.b < 2 || f.b > 4) return null;
      var d = f.f === '1' ? 0 : f.f === 'n' ? 1
        : f.f === 'n^2' ? 2 : f.f === 'n^3' ? 3 : -1;
      if (d < 0) return null;
      var logba = Math.log(f.a) / Math.log(f.b);
      var r = Math.round(logba);
      if (Math.abs(logba - r) > 1e-9 || r > 3) return null; // non-integer: out of scope
      if (d < r) return r === 0 ? '1' : r === 1 ? 'n' : 'n^' + r;
      if (d === r) return d === 0 ? 'log n' : d === 1 ? 'n log n' : 'n^' + d + ' log n';
      return d === 0 ? '1' : d === 1 ? 'n' : 'n^' + d;
    }
    if (f.kind === 'loops') {
      if (f.N < 2 || f.N > 30) return null;
      var v = f.bound === 'i' ? f.N * (f.N + 1) / 2
        : f.bound === 'n' ? f.N * f.N
        : f.N * (f.N + 1) * (2 * f.N + 1) / 6;
      return String(v);
    }
    if (f.kind === 'binary') {
      if (f.N < 1 || f.N > 10000) return null;
      return String(Math.floor(Math.log2(f.N)) + 1);
    }
    if (f.kind === 'bubble') {
      if (f.N < 2 || f.N > 200) return null;
      return String(f.N * (f.N - 1) / 2);
    }
    if (f.kind === 'linrec') {
      if (f.c < 1 || f.c > 9 || f.t0 > 20 || f.N < 1 || f.N > 50) return null;
      return String(f.t0 + f.c * f.N);
    }
    return null;
  }

  function check(text) {
    var f = parse(text);
    var truth = f ? solve(f) : null;
    if (truth === null) {
      if (cap28) return cap28.check(text);
      return { verdict: 'ABSTAIN', kind: null, claimed: null, computed: null, confidence: 0,
        abstainMeter: 100, steps: [], receipt: { verdict: 'ABSTAIN', live_write: false } };
    }
    var ok = f.claim === truth;
    var verdict = ok ? 'ANSWER' : 'REJECT';
    return { verdict: verdict, kind: 'algo_' + f.kind,
      claimed: String(text).trim(), computed: truth, confidence: 100, abstainMeter: 0,
      steps: [ { label: 'Recompute exactly', detail: truth },
               { label: 'Verdict', detail: verdict + (ok ? ' — consistent'
                 : ' — inconsistent (lower-term/dropped-log/off-by-one trap caught)') } ],
      receipt: { verdict: verdict, live_write: false } };
  }
  var api = { check: check, parse: parse, family: 'arena.cap29.algorithms_complexity', live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaCap29 = api;
})(typeof window !== 'undefined' ? window : globalThis);
