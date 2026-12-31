// Arena capability 37 — probability distributions (pilot).
// Prereg: prereg-2026-12-29-arena-cap37-probability-distributions.md
// Seven bounded discrete shapes, exact rational recompute;
// canonical claim or REJECT. Else delegates arena-cap36.
// live_write=false.
(function (root) {
  'use strict';
  var cap36 = null;
  try { if (typeof require !== 'undefined') cap36 = require('./arena-cap36.js'); } catch (e) { cap36 = null; }
  if (!cap36 && root.ArenaCap36) cap36 = root.ArenaCap36;

  var NONCANON = '__noncanonical__';
  function gcd(a, b) { return b ? gcd(b, a % b) : Math.abs(a); }
  function rat(n, d) { d = d || 1; if (d < 0) { n = -n; d = -d; }
    var g = gcd(n, d) || 1; return [n / g, d / g]; }
  function add(x, y) { return rat(x[0] * y[1] + y[0] * x[1], x[1] * y[1]); }
  function sub(x, y) { return rat(x[0] * y[1] - y[0] * x[1], x[1] * y[1]); }
  function mul(x, y) { return rat(x[0] * y[0], x[1] * y[1]); }
  function div(x, y) { return rat(x[0] * y[1], x[1] * y[0]); }
  function pow(x, e) { return rat(Math.pow(x[0], e), Math.pow(x[1], e)); }
  function fmt(x) { return x[1] === 1 ? String(x[0]) : x[0] + '/' + x[1]; }
  function choose(n, k) { if (k < 0 || k > n) return 0;
    k = Math.min(k, n - k); var r = 1, i;
    for (i = 0; i < k; i++) r = r * (n - i) / (i + 1); return r; }
  function binomPmf(n, k, p) {
    return mul(rat(choose(n, k)), mul(pow(p, k), pow(sub(rat(1), p), n - k)));
  }
  // Canonical p = a/b, 1<=a<b<=6, reduced; null if out of scope.
  function parseP(tok) {
    var m = tok.match(/^(\d+)\/(\d+)$/);
    if (!m) return null;
    var a = parseInt(m[1], 10), b = parseInt(m[2], 10);
    if (String(a) !== m[1] || String(b) !== m[2]) return null;
    if (a < 1 || a >= b || b > 6 || gcd(a, b) !== 1) return null;
    return rat(a, b);
  }
  function intIn(tok, lo, hi) {
    if (!/^\d+$/.test(tok)) return null;
    var v = parseInt(tok, 10);
    if (String(v) !== tok || v < lo || v > hi) return null;
    return v;
  }
  function canonClaim(c) {
    var m = c.match(/^(-?)(\d+)(?:\/(\d+))?$/);
    if (!m) return false;
    if (m[2].length > 1 && m[2].charAt(0) === '0') return false;
    if (m[1] === '-' && m[2] === '0') return false;
    if (m[3] !== undefined) {
      var d = parseInt(m[3], 10);
      if (m[3].length > 1 && m[3].charAt(0) === '0') return false;
      if (d <= 1 || gcd(parseInt(m[2], 10), d) !== 1) return false;
    }
    return true;
  }

  var C = '(-?[0-9]+(?:\\/[0-9]+)?)';
  var P = '([0-9]+\\/[0-9]+)';
  function parse(text) {
    var t = String(text == null ? '' : text).trim(), m;
    m = t.match(new RegExp('^binomial probability P\\(X=(\\d+)\\) for n=(\\d+) and p=' + P + ' = ' + C + '$')) ||
        t.match(new RegExp('^the binomial probability P\\(X=(\\d+)\\) for n=(\\d+) and p=' + P + ' equals ' + C + '$'));
    if (m) return { kind: 'binompmf', k: m[1], n: m[2], p: m[3], claim: m[4] };
    m = t.match(new RegExp('^binomial cumulative probability P\\(X<=(\\d+)\\) for n=(\\d+) and p=' + P + ' = ' + C + '$')) ||
        t.match(new RegExp('^the binomial cumulative probability P\\(X<=(\\d+)\\) for n=(\\d+) and p=' + P + ' equals ' + C + '$'));
    if (m) return { kind: 'binomcdf', k: m[1], n: m[2], p: m[3], claim: m[4] };
    m = t.match(new RegExp('^binomial variance for n=(\\d+) and p=' + P + ' = ' + C + '$')) ||
        t.match(new RegExp('^the binomial variance for n=(\\d+) and p=' + P + ' equals ' + C + '$'));
    if (m) return { kind: 'binomvar', n: m[1], p: m[2], claim: m[3] };
    m = t.match(new RegExp('^geometric probability P\\(X=(\\d+)\\) for p=' + P + ' = ' + C + '$')) ||
        t.match(new RegExp('^the geometric probability P\\(X=(\\d+)\\) for p=' + P + ' equals ' + C + '$'));
    if (m) return { kind: 'geopmf', k: m[1], p: m[2], claim: m[3] };
    m = t.match(new RegExp('^geometric mean for p=' + P + ' = ' + C + '$')) ||
        t.match(new RegExp('^the geometric mean for p=' + P + ' equals ' + C + '$'));
    if (m) return { kind: 'geomean', p: m[1], claim: m[2] };
    m = t.match(new RegExp('^hypergeometric probability P\\(X=(\\d+)\\) for population (\\d+), successes (\\d+), draws (\\d+) = ' + C + '$')) ||
        t.match(new RegExp('^the hypergeometric probability P\\(X=(\\d+)\\) for population (\\d+), successes (\\d+), draws (\\d+) equals ' + C + '$'));
    if (m) return { kind: 'hyper', k: m[1], N: m[2], K: m[3], D: m[4], claim: m[5] };
    m = t.match(new RegExp('^discrete uniform variance for integers (\\d+) to (\\d+) = ' + C + '$')) ||
        t.match(new RegExp('^the discrete uniform variance for integers (\\d+) to (\\d+) equals ' + C + '$'));
    if (m) return { kind: 'uniformvar', A: m[1], B: m[2], claim: m[3] };
    return null;
  }

  // Returns truth string, NONCANON, or null (out of scope -> delegate).
  function solve(f) {
    var p, q, n, k, i, s;
    if (f.kind === 'binompmf' || f.kind === 'binomcdf' || f.kind === 'binomvar') {
      p = parseP(f.p); if (!p) return null;
      n = intIn(f.n, 1, f.kind === 'binompmf' ? 10 : f.kind === 'binomcdf' ? 8 : 12);
      if (n === null) return null;
      if (f.kind === 'binomvar') {
        if (n < 2) return null;
        s = mul(rat(n), mul(p, sub(rat(1), p)));
      } else {
        k = intIn(f.k, 0, n); if (k === null) return null;
        if (f.kind === 'binompmf') s = binomPmf(n, k, p);
        else { s = rat(0); for (i = 0; i <= k; i++) s = add(s, binomPmf(n, i, p)); }
      }
      return canonClaim(f.claim) ? fmt(s) : NONCANON;
    }
    if (f.kind === 'geopmf' || f.kind === 'geomean') {
      p = parseP(f.p); if (!p) return null;
      q = sub(rat(1), p);
      if (f.kind === 'geomean') s = div(rat(1), p);
      else {
        k = intIn(f.k, 1, 6); if (k === null) return null;
        s = mul(pow(q, k - 1), p);
      }
      return canonClaim(f.claim) ? fmt(s) : NONCANON;
    }
    if (f.kind === 'hyper') {
      var N = intIn(f.N, 6, 12), K = intIn(f.K, 1, 11), D = intIn(f.D, 1, 5);
      k = intIn(f.k, 0, 5);
      if (N === null || K === null || D === null || k === null) return null;
      if (K > N - 1 || D > Math.min(5, N - 1)) return null;
      if (k < Math.max(0, D - (N - K)) || k > Math.min(D, K)) return null;
      s = rat(choose(K, k) * choose(N - K, D - k), choose(N, D));
      return canonClaim(f.claim) ? fmt(s) : NONCANON;
    }
    if (f.kind === 'uniformvar') {
      var A = intIn(f.A, 0, 11), B = intIn(f.B, 1, 12);
      if (A === null || B === null || B <= A) return null;
      var m = B - A + 1;
      if (m < 2 || m > 12) return null;
      return canonClaim(f.claim) ? fmt(rat(m * m - 1, 12)) : NONCANON;
    }
    return null;
  }

  function check(text) {
    var f = parse(text);
    var truth = f ? solve(f) : null;
    if (truth === null) {
      if (cap36) return cap36.check(text);
      return { verdict: 'ABSTAIN', kind: null, claimed: null, computed: null, confidence: 0,
        abstainMeter: 100, steps: [], receipt: { verdict: 'ABSTAIN', live_write: false } };
    }
    var ok = f.claim === truth;
    var verdict = ok ? 'ANSWER' : 'REJECT';
    return { verdict: verdict, kind: 'probdist_' + f.kind,
      claimed: String(text).trim(),
      computed: truth === NONCANON ? 'non-canonical numeral' : truth,
      confidence: 100, abstainMeter: 0,
      steps: [ { label: 'Recompute exactly', detail: truth === NONCANON
                   ? 'non-canonical numeral' : truth },
               { label: 'Verdict', detail: verdict + (ok ? ' — consistent'
                 : ' — inconsistent (distribution trap caught)') } ],
      receipt: { verdict: verdict, live_write: false } };
  }
  var api = { check: check, parse: parse, family: 'arena.cap37.probability_distributions', live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaCap37 = api;
})(typeof window !== 'undefined' ? window : globalThis);
