// Arena capability 33 — finite fields (pilot tier).
// Prereg: prereg-2026-12-29-arena-cap33-finite-fields.md
// Six bounded shapes, exact recompute; canonical claim or REJECT.
// Else delegates arena-cap32. live_write=false.
(function (root) {
  'use strict';
  var cap32 = null;
  try { if (typeof require !== 'undefined') cap32 = require('./arena-cap32.js'); } catch (e) { cap32 = null; }
  if (!cap32 && root.ArenaCap32) cap32 = root.ArenaCap32;

  var PRIMES = { 5:1, 7:1, 11:1, 13:1, 17:1, 19:1, 23:1, 29:1, 31:1 };
  var NONCANON = '__noncanonical__';
  function canonDec(s) { return s === '0' || s.charAt(0) !== '0'; }
  function canonBin(s) { return s === '0' || s.charAt(0) === '1'; }
  function mod(a, p) { return ((a % p) + p) % p; }
  function inv(a, p) { for (var x = 1; x < p; x++) if ((a * x) % p === 1) return x; return null; }
  function powmod(a, k, p) { var r = 1 % p; for (var i = 0; i < k; i++) r = (r * a) % p; return r; }
  function order(a, p) { var r = 1; for (var d = 1; d <= p; d++) { r = (r * a) % p; if (r === 1) return d; } return null; }
  function clmul(x, y) { var r = 0; while (y) { if (y & 1) r ^= x; x <<= 1; y >>= 1; } return r; }
  function gf2mul(x, y, poly, n) {
    var r = clmul(x, y);
    for (var d = 2 * n - 2; d >= n; d--) if ((r >> d) & 1) r ^= poly << (d - n);
    return r;
  }

  function parse(text) {
    var t = String(text == null ? '' : text).trim(), m;
    m = t.match(/^in GF\((\d+)\), (\d+) (\+|\*) (\d+) = (\d+)$/) ||
        t.match(/^in the finite field with (\d+) elements, (\d+) (plus|times) (\d+) equals (\d+)$/);
    if (m) return { kind: (m[3] === '+' || m[3] === 'plus') ? 'add' : 'mul',
                    p: m[1], a: m[2], b: m[4], claim: m[5] };
    m = t.match(/^the inverse of (\d+) in GF\((\d+)\) equals (\d+)$/);
    if (m) return { kind: 'inverse', a: m[1], p: m[2], claim: m[3] };
    m = t.match(/^in GF\((\d+)\), the multiplicative inverse of (\d+) is (\d+)$/);
    if (m) return { kind: 'inverse', p: m[1], a: m[2], claim: m[3] };
    m = t.match(/^in GF\((\d+)\), (\d+)\^(\d+) = (\d+)$/);
    if (m) return { kind: 'power', p: m[1], a: m[2], k: m[3], claim: m[4] };
    m = t.match(/^(\d+) raised to the power (\d+) in GF\((\d+)\) equals (\d+)$/);
    if (m) return { kind: 'power', a: m[1], k: m[2], p: m[3], claim: m[4] };
    m = t.match(/^the multiplicative order of (\d+) in GF\((\d+)\) equals (\d+)$/);
    if (m) return { kind: 'order', a: m[1], p: m[2], claim: m[3] };
    m = t.match(/^in GF\((\d+)\), (\d+) has multiplicative order (\d+)$/);
    if (m) return { kind: 'order', p: m[1], a: m[2], claim: m[3] };
    m = t.match(/^in GF\(2\^(\d+)\) with polynomial ([01]+), ([01]+) \* ([01]+) = ([01]+)$/);
    if (m) return { kind: 'gf2mul', n: m[1], poly: m[2], a: m[3], b: m[4], claim: m[5] };
    m = t.match(/^multiplying ([01]+) by ([01]+) in GF\(2\^(\d+)\) modulo polynomial ([01]+) gives ([01]+)$/);
    if (m) return { kind: 'gf2mul', a: m[1], b: m[2], n: m[3], poly: m[4], claim: m[5] };
    return null;
  }

  // Returns truth string, NONCANON, or null (out of scope -> delegate).
  function solve(f) {
    var i, toks;
    if (f.kind === 'gf2mul') {
      var n = parseInt(f.n, 10);
      var wantPoly = n === 3 ? '1011' : n === 4 ? '10011' : null;
      if (!wantPoly || f.poly !== wantPoly) return null;
      if (f.a.length > n || f.b.length > n || f.claim.length > 8) return null;
      toks = [f.a, f.b, f.claim];
      for (i = 0; i < toks.length; i++) if (!canonBin(toks[i])) return NONCANON;
      var tv = gf2mul(parseInt(f.a, 2), parseInt(f.b, 2), parseInt(f.poly, 2), n);
      return tv.toString(2);
    }
    var p = parseInt(f.p, 10);
    if (!PRIMES[p]) return null;
    var a = parseInt(f.a, 10);
    if (a >= p) return null;
    if (f.claim.length > 3) return null;
    toks = [f.p, f.a, f.claim];
    if (f.b !== undefined) toks.push(f.b);
    if (f.k !== undefined) toks.push(f.k);
    for (i = 0; i < toks.length; i++) if (!canonDec(toks[i])) return NONCANON;
    if (f.kind === 'add') { var b1 = parseInt(f.b, 10); if (b1 >= p) return null; return String(mod(a + b1, p)); }
    if (f.kind === 'mul') { var b2 = parseInt(f.b, 10); if (b2 >= p) return null; return String(mod(a * b2, p)); }
    if (f.kind === 'inverse') { if (a === 0) return null; return String(inv(a, p)); }
    if (f.kind === 'power') { var k = parseInt(f.k, 10); if (k > 12) return null; return String(powmod(a, k, p)); }
    if (f.kind === 'order') { if (a === 0) return null; return String(order(a, p)); }
    return null;
  }

  function check(text) {
    var f = parse(text);
    var truth = f ? solve(f) : null;
    if (truth === null) {
      if (cap32) return cap32.check(text);
      return { verdict: 'ABSTAIN', kind: null, claimed: null, computed: null, confidence: 0,
        abstainMeter: 100, steps: [], receipt: { verdict: 'ABSTAIN', live_write: false } };
    }
    var ok = f.claim === truth;
    var verdict = ok ? 'ANSWER' : 'REJECT';
    return { verdict: verdict, kind: 'ff_' + f.kind,
      claimed: String(text).trim(),
      computed: truth === NONCANON ? 'non-canonical numeral' : truth,
      confidence: 100, abstainMeter: 0,
      steps: [ { label: 'Recompute exactly in the field', detail: truth === NONCANON
                   ? 'non-canonical numeral' : truth },
               { label: 'Verdict', detail: verdict + (ok ? ' — consistent'
                 : ' — inconsistent (unreduced/wrong-modulus/inverse trap caught)') } ],
      receipt: { verdict: verdict, live_write: false } };
  }
  var api = { check: check, parse: parse, family: 'arena.cap33.finite_fields', live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaCap33 = api;
})(typeof window !== 'undefined' ? window : globalThis);
