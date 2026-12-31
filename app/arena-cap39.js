// Arena capability 39 — Markov chains (pilot).
// Prereg: prereg-2026-12-29-arena-cap39-markov-chains.md
// Seven bounded two-state shapes, exact rational recompute;
// canonical claim or REJECT. Else delegates arena-cap38.
// live_write=false.
(function (root) {
  'use strict';
  var cap38 = null;
  try { if (typeof require !== 'undefined') cap38 = require('./arena-cap38.js'); } catch (e) { cap38 = null; }
  if (!cap38 && root.ArenaCap38) cap38 = root.ArenaCap38;

  var NONCANON = '__noncanonical__';
  function gcd(a, b) { return b ? gcd(b, a % b) : Math.abs(a); }
  function rat(n, d) { d = d || 1; if (d < 0) { n = -n; d = -d; }
    var g = gcd(n, d) || 1; return [n / g, d / g]; }
  function add(x, y) { return rat(x[0] * y[1] + y[0] * x[1], x[1] * y[1]); }
  function mul(x, y) { return rat(x[0] * y[0], x[1] * y[1]); }
  function div(x, y) { return rat(x[0] * y[1], x[1] * y[0]); }
  function fmt(x) { return x[1] === 1 ? String(x[0]) : x[0] + '/' + x[1]; }
  function matMul(X, Y) {
    return [0, 1].map(function (i) { return [0, 1].map(function (j) {
      return add(mul(X[i][0], Y[0][j]), mul(X[i][1], Y[1][j]));
    }); });
  }

  // Canonical entry: 0, 1, or reduced a/b, 1<=a<b<=6; null if out of scope.
  function parseEntry(tok) {
    var m = tok.match(/^(\d+)(?:\/(\d+))?$/);
    if (!m) return null;
    var a = parseInt(m[1], 10);
    if (String(a) !== m[1]) return null;
    if (m[2] === undefined) return (a === 0 || a === 1) ? rat(a) : null;
    var b = parseInt(m[2], 10);
    if (String(b) !== m[2]) return null;
    if (a < 1 || a >= b || b > 6 || gcd(a, b) !== 1) return null;
    return rat(a, b);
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
  var E = '([0-9]+(?:\\/[0-9]+)?)';
  var MAT = '\\[\\[' + E + ', ' + E + '\\], \\[' + E + ', ' + E + '\\]\\]';
  function both(t, body) {
    return t.match(new RegExp('^' + body + ' = ' + C + '$')) ||
           t.match(new RegExp('^the ' + body + ' equals ' + C + '$'));
  }
  function parse(text) {
    var t = String(text == null ? '' : text).trim(), m;
    m = both(t, 'markov (one-step|two-step|three-step) transition probability from ([AB]) to ([AB]) for transition matrix ' + MAT);
    if (m) return { kind: m[1] === 'one-step' ? 'onestep' : m[1] === 'two-step' ? 'twostep' : 'threestep',
      x: m[2], y: m[3], entries: [m[4], m[5], m[6], m[7]], claim: m[8] };
    m = both(t, 'markov stationary probability of ([AB]) for transition matrix ' + MAT);
    if (m) return { kind: 'stationary', x: m[1], entries: [m[2], m[3], m[4], m[5]], claim: m[6] };
    m = both(t, 'markov mean recurrence time of ([AB]) for transition matrix ' + MAT);
    if (m) return { kind: 'recurrence', x: m[1], entries: [m[2], m[3], m[4], m[5]], claim: m[6] };
    m = both(t, 'markov expected hitting time from ([AB]) to ([AB]) for transition matrix ' + MAT);
    if (m) return { kind: 'hitting', x: m[1], y: m[2], entries: [m[3], m[4], m[5], m[6]], claim: m[7] };
    m = both(t, 'markov path probability for path ([AB](?: [AB]){3}) for transition matrix ' + MAT);
    if (m) return { kind: 'path', path: m[1].split(' '), entries: [m[2], m[3], m[4], m[5]], claim: m[6] };
    return null;
  }

  // Returns truth string, NONCANON, or null (out of scope -> delegate).
  function solve(f) {
    var e = f.entries.map(parseEntry);
    if (e.some(function (v) { return v === null; })) return null;
    var M = [[e[0], e[1]], [e[2], e[3]]];
    var row0 = add(M[0][0], M[0][1]), row1 = add(M[1][0], M[1][1]);
    if (fmt(row0) !== '1' || fmt(row1) !== '1') return null;
    var p = M[0][1], q = M[1][0];
    // Irreducible scope: off-diagonals strictly between 0 and 1.
    if (p[0] <= 0 || q[0] <= 0 || fmt(p) === '1' || fmt(q) === '1') return null;
    var idx = function (s) { return s === 'A' ? 0 : 1; };
    var pi = [div(q, add(p, q)), div(p, add(p, q))];
    var s;
    if (f.kind === 'onestep' || f.kind === 'twostep' || f.kind === 'threestep') {
      var P = f.kind === 'onestep' ? M
        : f.kind === 'twostep' ? matMul(M, M)
        : matMul(matMul(M, M), M);
      s = P[idx(f.x)][idx(f.y)];
    } else if (f.kind === 'stationary') {
      s = pi[idx(f.x)];
    } else if (f.kind === 'recurrence') {
      s = div(rat(1), pi[idx(f.x)]);
    } else if (f.kind === 'hitting') {
      if (f.x === f.y) return null;
      s = div(rat(1), f.x === 'A' ? p : q);
    } else if (f.kind === 'path') {
      var ix = f.path.map(idx);
      s = mul(mul(M[ix[0]][ix[1]], M[ix[1]][ix[2]]), M[ix[2]][ix[3]]);
    } else return null;
    return canonClaim(f.claim) ? fmt(s) : NONCANON;
  }

  function check(text) {
    var f = parse(text);
    var truth = f ? solve(f) : null;
    if (truth === null) {
      if (cap38) return cap38.check(text);
      return { verdict: 'ABSTAIN', kind: null, claimed: null, computed: null, confidence: 0,
        abstainMeter: 100, steps: [], receipt: { verdict: 'ABSTAIN', live_write: false } };
    }
    var ok = f.claim === truth;
    var verdict = ok ? 'ANSWER' : 'REJECT';
    return { verdict: verdict, kind: 'markov_' + f.kind,
      claimed: String(text).trim(),
      computed: truth === NONCANON ? 'non-canonical numeral' : truth,
      confidence: 100, abstainMeter: 0,
      steps: [ { label: 'Recompute exactly', detail: truth === NONCANON
                   ? 'non-canonical numeral' : truth },
               { label: 'Verdict', detail: verdict + (ok ? ' — consistent'
                 : ' — inconsistent (markov trap caught)') } ],
      receipt: { verdict: verdict, live_write: false } };
  }
  var api = { check: check, parse: parse, family: 'arena.cap39.markov_chains', live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaCap39 = api;
})(typeof window !== 'undefined' ? window : globalThis);
