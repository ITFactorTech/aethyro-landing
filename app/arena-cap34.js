// Arena capability 34 — cryptography arithmetic, toy RSA + DH (pilot).
// Prereg: prereg-2026-12-29-arena-cap34-cryptography-arithmetic.md
// Seven bounded shapes, exact recompute; canonical claim or REJECT.
// Toy parameters only, no secrets. Else delegates arena-cap33.
// live_write=false.
(function (root) {
  'use strict';
  var cap33 = null;
  try { if (typeof require !== 'undefined') cap33 = require('./arena-cap33.js'); } catch (e) { cap33 = null; }
  if (!cap33 && root.ArenaCap33) cap33 = root.ArenaCap33;

  var RSA_PRIMES = { 11:1, 13:1, 17:1, 19:1, 23:1, 29:1, 31:1, 37:1, 41:1, 43:1, 47:1, 53:1 };
  var DH_PRIMES = { 23:1, 29:1, 31:1, 37:1, 41:1, 43:1, 47:1, 53:1 };
  var ES = { 3:1, 5:1, 7:1, 11:1, 13:1, 17:1 };
  var NONCANON = '__noncanonical__';
  function canon(s) { return s === '0' || s.charAt(0) !== '0'; }
  function gcd(a, b) { return b ? gcd(b, a % b) : a; }
  function inv(a, m) { for (var x = 1; x < m; x++) if ((a * x) % m === 1) return x; return null; }
  function powmod(a, k, m) {
    var r = 1 % m, b = ((a % m) + m) % m;
    while (k > 0) { if (k & 1) r = (r * b) % m; b = (b * b) % m; k >>= 1; }
    return r;
  }

  function parse(text) {
    var t = String(text == null ? '' : text).trim(), m;
    m = t.match(/^RSA with p = (\d+), q = (\d+), modulus n = (\d+)$/) ||
        t.match(/^in RSA where the primes are (\d+) and (\d+), the modulus equals (\d+)$/);
    if (m) return { kind: 'modulus', p: m[1], q: m[2], claim: m[3] };
    m = t.match(/^RSA with p = (\d+), q = (\d+), phi\(n\) = (\d+)$/) ||
        t.match(/^in RSA where the primes are (\d+) and (\d+), Euler's totient of the modulus equals (\d+)$/);
    if (m) return { kind: 'totient', p: m[1], q: m[2], claim: m[3] };
    m = t.match(/^RSA with p = (\d+), q = (\d+), e = (\d+), private exponent d = (\d+)$/) ||
        t.match(/^in RSA where the primes are (\d+) and (\d+) with public exponent (\d+), the private exponent equals (\d+)$/);
    if (m) return { kind: 'private', p: m[1], q: m[2], e: m[3], claim: m[4] };
    m = t.match(/^RSA encrypt m = (\d+) with p = (\d+), q = (\d+), e = (\d+) gives c = (\d+)$/);
    if (m) return { kind: 'encrypt', x: m[1], p: m[2], q: m[3], e: m[4], claim: m[5] };
    m = t.match(/^encrypting message (\d+) under RSA primes (\d+) and (\d+) with public exponent (\d+) gives ciphertext (\d+)$/);
    if (m) return { kind: 'encrypt', x: m[1], p: m[2], q: m[3], e: m[4], claim: m[5] };
    m = t.match(/^RSA decrypt c = (\d+) with p = (\d+), q = (\d+), d = (\d+) gives m = (\d+)$/);
    if (m) return { kind: 'decrypt', x: m[1], p: m[2], q: m[3], d: m[4], claim: m[5] };
    m = t.match(/^decrypting ciphertext (\d+) under RSA primes (\d+) and (\d+) with private exponent (\d+) gives message (\d+)$/);
    if (m) return { kind: 'decrypt', x: m[1], p: m[2], q: m[3], d: m[4], claim: m[5] };
    m = t.match(/^Diffie-Hellman with p = (\d+), g = (\d+), a = (\d+), public value A = (\d+)$/) ||
        t.match(/^in Diffie-Hellman with prime (\d+) and generator (\d+), private value (\d+) gives public value (\d+)$/);
    if (m) return { kind: 'dh_public', p: m[1], g: m[2], a: m[3], claim: m[4] };
    m = t.match(/^Diffie-Hellman with p = (\d+), B = (\d+), a = (\d+), shared secret s = (\d+)$/) ||
        t.match(/^in Diffie-Hellman with prime (\d+), peer public value (\d+) and private value (\d+) give shared secret (\d+)$/);
    if (m) return { kind: 'dh_shared', p: m[1], B: m[2], a: m[3], claim: m[4] };
    return null;
  }

  // Returns truth string, NONCANON, or null (out of scope -> delegate).
  function solve(f) {
    var i, toks = [f.p, f.claim];
    if (f.q !== undefined) toks.push(f.q);
    if (f.e !== undefined) toks.push(f.e);
    if (f.d !== undefined) toks.push(f.d);
    if (f.x !== undefined) toks.push(f.x);
    if (f.g !== undefined) toks.push(f.g);
    if (f.B !== undefined) toks.push(f.B);
    if (f.a !== undefined) toks.push(f.a);
    if (f.claim.length > 4) return null;
    for (i = 0; i < toks.length; i++) if (!canon(toks[i])) return NONCANON;
    var p = parseInt(f.p, 10);
    if (f.kind === 'dh_public' || f.kind === 'dh_shared') {
      if (!DH_PRIMES[p]) return null;
      var a = parseInt(f.a, 10);
      if (a < 2 || a > p - 2) return null;
      if (f.kind === 'dh_public') {
        var g = parseInt(f.g, 10);
        if (g < 2 || g > p - 2) return null;
        return String(powmod(g, a, p));
      }
      var B = parseInt(f.B, 10);
      if (B < 1 || B >= p) return null;
      return String(powmod(B, a, p));
    }
    var q = parseInt(f.q, 10);
    if (!RSA_PRIMES[p] || !RSA_PRIMES[q] || p === q) return null;
    var n = p * q, phi = (p - 1) * (q - 1);
    if (f.kind === 'modulus') return String(n);
    if (f.kind === 'totient') return String(phi);
    if (f.kind === 'decrypt') {
      var d = parseInt(f.d, 10), c = parseInt(f.x, 10);
      if (d <= 1 || d >= phi || c >= n) return null;
      return String(powmod(c, d, n));
    }
    var e = parseInt(f.e, 10);
    if (!ES[e] || gcd(e, phi) !== 1) return null;
    if (f.kind === 'private') return String(inv(e, phi));
    if (f.kind === 'encrypt') {
      var msg = parseInt(f.x, 10);
      if (msg >= n) return null;
      return String(powmod(msg, e, n));
    }
    return null;
  }

  function check(text) {
    var f = parse(text);
    var truth = f ? solve(f) : null;
    if (truth === null) {
      if (cap33) return cap33.check(text);
      return { verdict: 'ABSTAIN', kind: null, claimed: null, computed: null, confidence: 0,
        abstainMeter: 100, steps: [], receipt: { verdict: 'ABSTAIN', live_write: false } };
    }
    var ok = f.claim === truth;
    var verdict = ok ? 'ANSWER' : 'REJECT';
    return { verdict: verdict, kind: 'crypto_' + f.kind,
      claimed: String(text).trim(),
      computed: truth === NONCANON ? 'non-canonical numeral' : truth,
      confidence: 100, abstainMeter: 0,
      steps: [ { label: 'Recompute exactly (toy parameters)', detail: truth === NONCANON
                   ? 'non-canonical numeral' : truth },
               { label: 'Verdict', detail: verdict + (ok ? ' — consistent'
                 : ' — inconsistent (unreduced/wrong-modulus/inverse trap caught)') } ],
      receipt: { verdict: verdict, live_write: false } };
  }
  var api = { check: check, parse: parse, family: 'arena.cap34.cryptography_arithmetic', live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaCap34 = api;
})(typeof window !== 'undefined' ? window : globalThis);
