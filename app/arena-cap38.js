// Arena capability 38 — Bayesian inference (pilot).
// Prereg: prereg-2026-12-29-arena-cap38-bayesian-inference.md
// Seven bounded updating shapes, exact rational recompute;
// canonical claim or REJECT. Else delegates arena-cap37.
// live_write=false.
(function (root) {
  'use strict';
  var cap37 = null;
  try { if (typeof require !== 'undefined') cap37 = require('./arena-cap37.js'); } catch (e) { cap37 = null; }
  if (!cap37 && root.ArenaCap37) cap37 = root.ArenaCap37;

  var NONCANON = '__noncanonical__';
  function gcd(a, b) { return b ? gcd(b, a % b) : Math.abs(a); }
  function rat(n, d) { d = d || 1; if (d < 0) { n = -n; d = -d; }
    var g = gcd(n, d) || 1; return [n / g, d / g]; }
  function add(x, y) { return rat(x[0] * y[1] + y[0] * x[1], x[1] * y[1]); }
  function sub(x, y) { return rat(x[0] * y[1] - y[0] * x[1], x[1] * y[1]); }
  function mul(x, y) { return rat(x[0] * y[0], x[1] * y[1]); }
  function div(x, y) { return rat(x[0] * y[1], x[1] * y[0]); }
  function fmt(x) { return x[1] === 1 ? String(x[0]) : x[0] + '/' + x[1]; }
  function oddsOf(p) { return div(p, sub(rat(1), p)); }
  function probOf(o) { return div(o, add(rat(1), o)); }

  // Canonical probability a/b, 1<=a<b<=10, reduced; null if out of scope.
  function parseProb(tok) {
    var m = tok.match(/^(\d+)\/(\d+)$/);
    if (!m) return null;
    var a = parseInt(m[1], 10), b = parseInt(m[2], 10);
    if (String(a) !== m[1] || String(b) !== m[2]) return null;
    if (a < 1 || a >= b || b > 10 || gcd(a, b) !== 1) return null;
    return rat(a, b);
  }
  // Canonical Bayes factor: integer 2-10, or reduced a/b, 1<=a,b<=10, a!=b.
  function parseFactor(tok) {
    var m = tok.match(/^(\d+)(?:\/(\d+))?$/);
    if (!m) return null;
    var a = parseInt(m[1], 10);
    if (String(a) !== m[1]) return null;
    if (m[2] === undefined) return (a >= 2 && a <= 10) ? rat(a) : null;
    var b = parseInt(m[2], 10);
    if (String(b) !== m[2]) return null;
    if (a < 1 || a > 10 || b < 1 || b > 10 || a === b || gcd(a, b) !== 1) return null;
    return rat(a, b);
  }
  // Canonical prior odds a/b, 1<=a,b<=10, a!=b, reduced.
  function parseOdds(tok) {
    var m = tok.match(/^(\d+)\/(\d+)$/);
    if (!m) return null;
    var a = parseInt(m[1], 10), b = parseInt(m[2], 10);
    if (String(a) !== m[1] || String(b) !== m[2]) return null;
    if (a < 1 || a > 10 || b < 1 || b > 10 || a === b || gcd(a, b) !== 1) return null;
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
  var B = '([0-9]+(?:\\/[0-9]+)?)';
  function both(t, body) {
    return t.match(new RegExp('^' + body + ' = ' + C + '$')) ||
           t.match(new RegExp('^the ' + body + ' equals ' + C + '$'));
  }
  function parse(text) {
    var t = String(text == null ? '' : text).trim(), m;
    m = both(t, 'bayesian posterior P\\(H\\|E\\) for prior ' + P + ', likelihood ' + P + ', false positive rate ' + P);
    if (m) return { kind: 'posterior', p: m[1], l: m[2], f: m[3], claim: m[4] };
    m = both(t, 'bayesian evidence P\\(E\\) for prior ' + P + ', likelihood ' + P + ', false positive rate ' + P);
    if (m) return { kind: 'evidence', p: m[1], l: m[2], f: m[3], claim: m[4] };
    m = both(t, 'bayesian posterior odds for prior ' + P + ' and bayes factor ' + B);
    if (m) return { kind: 'postodds', p: m[1], b: m[2], claim: m[3] };
    m = both(t, 'bayesian posterior probability for prior odds ' + P + ' and bayes factor ' + B);
    if (m) return { kind: 'postfromodds', o: m[1], b: m[2], claim: m[3] };
    m = both(t, 'bayesian sequential posterior for prior ' + P + ', bayes factor ' + B + ', bayes factor ' + B);
    if (m) return { kind: 'sequential', p: m[1], b1: m[2], b2: m[3], claim: m[4] };
    m = both(t, 'beta posterior mean for alpha (\\d+), beta (\\d+), successes (\\d+), failures (\\d+)');
    if (m) return { kind: 'betamean', a: m[1], b: m[2], s: m[3], f: m[4], claim: m[5] };
    m = both(t, 'bayesian negative posterior P\\(H\\|not E\\) for prior ' + P + ', sensitivity ' + P + ', specificity ' + P);
    if (m) return { kind: 'negposterior', p: m[1], se: m[2], sp: m[3], claim: m[4] };
    return null;
  }

  // Returns truth string, NONCANON, or null (out of scope -> delegate).
  function solve(f) {
    var s, p, l, q, b, o, num, alt;
    if (f.kind === 'posterior' || f.kind === 'evidence') {
      p = parseProb(f.p); l = parseProb(f.l); q = parseProb(f.f);
      if (!p || !l || !q) return null;
      num = mul(p, l); alt = mul(sub(rat(1), p), q);
      s = f.kind === 'posterior' ? div(num, add(num, alt)) : add(num, alt);
    } else if (f.kind === 'postodds') {
      p = parseProb(f.p); b = parseFactor(f.b);
      if (!p || !b) return null;
      s = mul(oddsOf(p), b);
    } else if (f.kind === 'postfromodds') {
      o = parseOdds(f.o); b = parseFactor(f.b);
      if (!o || !b) return null;
      s = probOf(mul(o, b));
    } else if (f.kind === 'sequential') {
      p = parseProb(f.p);
      var b1 = parseFactor(f.b1), b2 = parseFactor(f.b2);
      if (!p || !b1 || !b2) return null;
      s = probOf(mul(oddsOf(p), mul(b1, b2)));
    } else if (f.kind === 'betamean') {
      var A = intIn(f.a, 1, 10), Bb = intIn(f.b, 1, 10);
      var S = intIn(f.s, 0, 10), F = intIn(f.f, 0, 10);
      if (A === null || Bb === null || S === null || F === null) return null;
      if (S + F < 2) return null;
      s = rat(A + S, A + Bb + S + F);
    } else if (f.kind === 'negposterior') {
      p = parseProb(f.p);
      var se = parseProb(f.se), sp = parseProb(f.sp);
      if (!p || !se || !sp) return null;
      num = mul(p, sub(rat(1), se)); alt = mul(sub(rat(1), p), sp);
      s = div(num, add(num, alt));
    } else return null;
    return canonClaim(f.claim) ? fmt(s) : NONCANON;
  }

  function check(text) {
    var f = parse(text);
    var truth = f ? solve(f) : null;
    if (truth === null) {
      if (cap37) return cap37.check(text);
      return { verdict: 'ABSTAIN', kind: null, claimed: null, computed: null, confidence: 0,
        abstainMeter: 100, steps: [], receipt: { verdict: 'ABSTAIN', live_write: false } };
    }
    var ok = f.claim === truth;
    var verdict = ok ? 'ANSWER' : 'REJECT';
    return { verdict: verdict, kind: 'bayes_' + f.kind,
      claimed: String(text).trim(),
      computed: truth === NONCANON ? 'non-canonical numeral' : truth,
      confidence: 100, abstainMeter: 0,
      steps: [ { label: 'Recompute exactly', detail: truth === NONCANON
                   ? 'non-canonical numeral' : truth },
               { label: 'Verdict', detail: verdict + (ok ? ' — consistent'
                 : ' — inconsistent (bayesian trap caught)') } ],
      receipt: { verdict: verdict, live_write: false } };
  }
  var api = { check: check, parse: parse, family: 'arena.cap38.bayesian_inference', live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaCap38 = api;
})(typeof window !== 'undefined' ? window : globalThis);
