// Arena capability 35 — coding theory (pilot).
// Prereg: prereg-2026-12-29-arena-cap35-coding-theory.md
// Seven bounded shapes, exact recompute; canonical claim or REJECT.
// Else delegates arena-cap34. live_write=false.
(function (root) {
  'use strict';
  var cap34 = null;
  try { if (typeof require !== 'undefined') cap34 = require('./arena-cap34.js'); } catch (e) { cap34 = null; }
  if (!cap34 && root.ArenaCap34) cap34 = root.ArenaCap34;

  var NONCANON = '__noncanonical__';
  function canon(s) { return s === '0' || s.charAt(0) !== '0'; }
  function pop(s) { var n = 0; for (var i = 0; i < s.length; i++) if (s[i] === '1') n++; return n; }
  function dist(a, b) { var n = 0; for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) n++; return n; }
  function encode74(d) {
    var b = d.split('').map(Number);
    var p1 = b[0]^b[1]^b[3], p2 = b[0]^b[2]^b[3], p4 = b[1]^b[2]^b[3];
    return '' + p1 + p2 + b[0] + p4 + b[1] + b[2] + b[3];
  }
  function syndrome74(w) {
    var b = w.split('').map(Number);
    return (b[0]^b[2]^b[4]^b[6]) + 2*(b[1]^b[2]^b[5]^b[6]) + 4*(b[3]^b[4]^b[5]^b[6]);
  }

  function parse(text) {
    var t = String(text == null ? '' : text).trim(), m;
    m = t.match(/^hamming distance between ([01]+) and ([01]+) = (\d+)$/) ||
        t.match(/^the hamming distance between ([01]+) and ([01]+) equals (\d+)$/);
    if (m) return { kind: 'distance', a: m[1], b: m[2], claim: m[3] };
    m = t.match(/^hamming weight of ([01]+) = (\d+)$/) ||
        t.match(/^the hamming weight of ([01]+) equals (\d+)$/);
    if (m) return { kind: 'weight', a: m[1], claim: m[2] };
    m = t.match(/^even parity bit for ([01]+) = (\d)$/) ||
        t.match(/^the even parity bit for ([01]+) equals (\d)$/);
    if (m) return { kind: 'parity', a: m[1], claim: m[2] };
    m = t.match(/^hamming\(7,4\) encoding of ([01]{4}) = ([01]{7})$/) ||
        t.match(/^the hamming\(7,4\) codeword for data ([01]{4}) is ([01]{7})$/);
    if (m) return { kind: 'encode', a: m[1], claim: m[2] };
    m = t.match(/^hamming\(7,4\) syndrome error position of ([01]{7}) = (\d)$/) ||
        t.match(/^for received word ([01]{7}), the hamming\(7,4\) error position is (\d)$/);
    if (m) return { kind: 'syndrome', a: m[1], claim: m[2] };
    m = t.match(/^minimum distance of code \{([01]+(?:,[01]+)+)\} = (\d+)$/) ||
        t.match(/^the minimum distance of the code \{([01]+(?:,[01]+)+)\} equals (\d+)$/);
    if (m) return { kind: 'mindist', words: m[1].split(','), claim: m[2] };
    m = t.match(/^a code with minimum distance (\d) corrects (\d) errors$/) ||
        t.match(/^a code whose minimum distance is (\d) can correct (\d) errors$/);
    if (m) return { kind: 'correct', d: m[1], claim: m[2] };
    return null;
  }

  // Returns truth string, NONCANON, or null (out of scope -> delegate).
  function solve(f) {
    var i, j;
    if (f.kind === 'encode') return encode74(f.a);
    if (!canon(f.claim) || f.claim.length > 2) return NONCANON;
    if (f.kind === 'distance') {
      if (f.a.length !== f.b.length || f.a.length < 4 || f.a.length > 12) return null;
      return String(dist(f.a, f.b));
    }
    if (f.kind === 'weight') {
      if (f.a.length < 4 || f.a.length > 16) return null;
      return String(pop(f.a));
    }
    if (f.kind === 'parity') {
      if (f.a.length < 3 || f.a.length > 12) return null;
      return String(pop(f.a) % 2);
    }
    if (f.kind === 'syndrome') return String(syndrome74(f.a));
    if (f.kind === 'mindist') {
      var w = f.words, len = w[0].length;
      if (w.length < 3 || w.length > 4 || len < 3 || len > 6) return null;
      for (i = 0; i < w.length; i++) {
        if (w[i].length !== len) return null;
        for (j = i + 1; j < w.length; j++) if (w[i] === w[j]) return null;
      }
      var best = len;
      for (i = 0; i < w.length; i++)
        for (j = i + 1; j < w.length; j++) best = Math.min(best, dist(w[i], w[j]));
      return String(best);
    }
    if (f.kind === 'correct') {
      var d = parseInt(f.d, 10);
      if (d < 2 || d > 9) return null;
      return String(Math.floor((d - 1) / 2));
    }
    return null;
  }

  function check(text) {
    var f = parse(text);
    var truth = f ? solve(f) : null;
    if (truth === null) {
      if (cap34) return cap34.check(text);
      return { verdict: 'ABSTAIN', kind: null, claimed: null, computed: null, confidence: 0,
        abstainMeter: 100, steps: [], receipt: { verdict: 'ABSTAIN', live_write: false } };
    }
    var ok = f.claim === truth;
    var verdict = ok ? 'ANSWER' : 'REJECT';
    return { verdict: verdict, kind: 'coding_' + f.kind,
      claimed: String(text).trim(),
      computed: truth === NONCANON ? 'non-canonical numeral' : truth,
      confidence: 100, abstainMeter: 0,
      steps: [ { label: 'Recompute exactly', detail: truth === NONCANON
                   ? 'non-canonical numeral' : truth },
               { label: 'Verdict', detail: verdict + (ok ? ' — consistent'
                 : ' — inconsistent (parity/syndrome/distance trap caught)') } ],
      receipt: { verdict: verdict, live_write: false } };
  }
  var api = { check: check, parse: parse, family: 'arena.cap35.coding_theory', live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaCap35 = api;
})(typeof window !== 'undefined' ? window : globalThis);
