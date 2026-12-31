// Arena capability 32 — binary arithmetic (pilot tier).
// Prereg: prereg-2026-12-29-arena-cap32-binary-arithmetic.md
// Six bounded shapes, exact recompute; canonical claim or REJECT.
// Else delegates arena-cap31. live_write=false.
(function (root) {
  'use strict';
  var cap31 = null;
  try { if (typeof require !== 'undefined') cap31 = require('./arena-cap31.js'); } catch (e) { cap31 = null; }
  if (!cap31 && root.ArenaCap31) cap31 = root.ArenaCap31;

  var NONCANON = '__noncanonical__';
  function canonBin(s) { return s === '0' || s.charAt(0) === '1'; }
  function canonDec(s) { return s === '0' || s.charAt(0) !== '0'; }
  function bin(v) { return v.toString(2); }
  // Returns truth string, NONCANON, or null (out of scope -> delegate).
  function finish(binToks, decToks, truth) {
    var i;
    for (i = 0; i < binToks.length; i++) if (!canonBin(binToks[i])) return NONCANON;
    for (i = 0; i < decToks.length; i++) if (!canonDec(decToks[i])) return NONCANON;
    return truth;
  }

  function parse(text) {
    var t = String(text == null ? '' : text).trim(), m;
    m = t.match(/^binary ([01]+) (\+|-|\*) ([01]+) = ([01]+)$/) ||
        t.match(/^in binary, ([01]+) (plus|minus|times) ([01]+) equals ([01]+)$/);
    if (m) return { kind: m[2] === '+' || m[2] === 'plus' ? 'add'
                        : m[2] === '-' || m[2] === 'minus' ? 'sub' : 'mul',
                    a: m[1], b: m[3], claim: m[4] };
    m = t.match(/^binary ([01]+) divided by ([01]+) quotient ([01]+) remainder ([01]+)$/) ||
        t.match(/^dividing binary ([01]+) by ([01]+) gives quotient ([01]+) and remainder ([01]+)$/);
    if (m) return { kind: 'divmod', a: m[1], b: m[2], claim: m[3] + ',' + m[4],
                    q: m[3], r: m[4] };
    m = t.match(/^binary ([01]+) in decimal equals (\d+)$/) ||
        t.match(/^the binary number ([01]+) equals (\d+) in decimal$/);
    if (m) return { kind: 'toDecimal', a: m[1], claim: m[2] };
    m = t.match(/^decimal (\d+) in binary equals ([01]+)$/) ||
        t.match(/^the decimal number (\d+) equals ([01]+) in binary$/);
    if (m) return { kind: 'toBinary', d: m[1], claim: m[2] };
    m = t.match(/^binary ([01]+) shifted (left|right) by (\d+) equals ([01]+)$/) ||
        t.match(/^shifting binary ([01]+) (left|right) by (\d+) gives ([01]+)$/);
    if (m) return { kind: 'shift', a: m[1], dir: m[2], k: m[3], claim: m[4] };
    return null;
  }

  function solve(f) {
    var a, b;
    if (f.kind === 'add' || f.kind === 'sub' || f.kind === 'mul') {
      var maxBits = f.kind === 'mul' ? 5 : 8;
      if (f.a.length > maxBits || f.b.length > maxBits || f.claim.length > 32) return null;
      a = parseInt(f.a, 2); b = parseInt(f.b, 2);
      if (f.kind === 'sub' && a < b) return null;
      var tv = f.kind === 'add' ? a + b : f.kind === 'sub' ? a - b : a * b;
      return finish([f.a, f.b, f.claim], [], bin(tv));
    }
    if (f.kind === 'divmod') {
      if (f.a.length > 8 || f.b.length > 8 || f.q.length > 32 || f.r.length > 32) return null;
      a = parseInt(f.a, 2); b = parseInt(f.b, 2);
      if (b === 0) return null;
      return finish([f.a, f.b, f.q, f.r], [],
        bin(Math.floor(a / b)) + ',' + bin(a % b));
    }
    if (f.kind === 'toDecimal') {
      if (f.a.length > 8 || f.claim.length > 4) return null;
      return finish([f.a], [f.claim], String(parseInt(f.a, 2)));
    }
    if (f.kind === 'toBinary') {
      if (f.claim.length > 32) return null;
      var d = parseInt(f.d, 10);
      if (d > 255) return null;
      return finish([f.claim], [f.d], bin(d));
    }
    if (f.kind === 'shift') {
      if (f.a.length > 8 || f.claim.length > 32) return null;
      var k = parseInt(f.k, 10);
      if (k < 1 || k > 4) return null;
      a = parseInt(f.a, 2);
      return finish([f.a, f.claim], [f.k], bin(f.dir === 'left' ? a << k : a >> k));
    }
    return null;
  }

  function check(text) {
    var f = parse(text);
    var truth = f ? solve(f) : null;
    if (truth === null) {
      if (cap31) return cap31.check(text);
      return { verdict: 'ABSTAIN', kind: null, claimed: null, computed: null, confidence: 0,
        abstainMeter: 100, steps: [], receipt: { verdict: 'ABSTAIN', live_write: false } };
    }
    var ok = f.claim === truth;
    var verdict = ok ? 'ANSWER' : 'REJECT';
    return { verdict: verdict, kind: 'bin_' + f.kind,
      claimed: String(text).trim(),
      computed: truth === NONCANON ? 'non-canonical numeral' : truth,
      confidence: 100, abstainMeter: 0,
      steps: [ { label: 'Recompute exactly', detail: truth === NONCANON
                   ? 'non-canonical numeral' : truth },
               { label: 'Verdict', detail: verdict + (ok ? ' — consistent'
                 : ' — inconsistent (carry/borrow/shift/conversion trap caught)') } ],
      receipt: { verdict: verdict, live_write: false } };
  }
  var api = { check: check, parse: parse, family: 'arena.cap32.binary_arithmetic', live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaCap32 = api;
})(typeof window !== 'undefined' ? window : globalThis);
