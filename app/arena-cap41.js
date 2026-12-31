// Arena capability 41 — optimization (pilot).
// Prereg: prereg-2026-12-29-arena-cap41-optimization.md
// Seven bounded shapes, exact integer/rational recompute;
// canonical claim or REJECT. Else delegates arena-cap40.
// live_write=false.
(function (root) {
  'use strict';
  var cap40 = null;
  try { if (typeof require !== 'undefined') cap40 = require('./arena-cap40.js'); } catch (e) { cap40 = null; }
  if (!cap40 && root.ArenaCap40) cap40 = root.ArenaCap40;

  var NONCANON = '__noncanonical__';
  function gcd(a, b) { return b ? gcd(b, a % b) : Math.abs(a); }
  function rat(n, d) { d = d || 1; if (d < 0) { n = -n; d = -d; }
    var g = gcd(n, d) || 1; return [n / g, d / g]; }
  function add(x, y) { return rat(x[0] * y[1] + y[0] * x[1], x[1] * y[1]); }
  function sub(x, y) { return rat(x[0] * y[1] - y[0] * x[1], x[1] * y[1]); }
  function mul(x, y) { return rat(x[0] * y[0], x[1] * y[1]); }
  function fmt(x) { return x[1] === 1 ? String(x[0]) : x[0] + '/' + x[1]; }

  // Canonical integer entry in [lo,hi]; null if out of scope.
  function parseEntry(tok, lo, hi) {
    if (!/^-?(0|[1-9][0-9]*)$/.test(tok)) return null;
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
  // Canonical positive step size, numerator/denominator in [1,9].
  function parseStep(tok) {
    if (!canonClaim(tok) || tok.charAt(0) === '-') return null;
    var parts = tok.split('/');
    var n = parseInt(parts[0], 10), d = parts.length > 1 ? parseInt(parts[1], 10) : 1;
    if (n < 1 || n > 9 || d < 1 || d > 9) return null;
    return rat(n, d);
  }

  var C = '(-?[0-9]+(?:\\/[0-9]+)?)';
  var I = '(-?[0-9]+)';
  var QUAD = 'quadratic a=' + I + ', b=' + I + ', c=' + I;
  var LP = 'maximize ' + I + ' x \\+ ' + I +
    ' y subject to x \\+ y <= ' + I + ', x >= 0, y >= 0';
  var ITEMS = '\\[\\(' + I + ', ' + I + '\\), \\(' + I + ', ' + I +
    '\\), \\(' + I + ', ' + I + '\\)\\]';
  function both(t, body, claim) {
    return t.match(new RegExp('^' + body + ' = ' + claim + '$')) ||
           t.match(new RegExp('^the ' + body + ' equals ' + claim + '$'));
  }
  function parse(text) {
    var t = String(text == null ? '' : text).trim(), m;
    m = both(t, 'optimization vertex x-coordinate for ' + QUAD, C);
    if (m) return { kind: 'vertex', entries: m.slice(1, 4), claim: m[4] };
    m = both(t, 'optimization extremum value for ' + QUAD, C);
    if (m) return { kind: 'extremum', entries: m.slice(1, 4), claim: m[4] };
    m = both(t, 'optimization gradient descent next x for ' + QUAD +
             ', start x0=' + I + ', step size s=' + C, C);
    if (m) return { kind: 'gradient', entries: m.slice(1, 5), step: m[5], claim: m[6] };
    m = both(t, 'optimization linear program maximum value for ' + LP, C);
    if (m) return { kind: 'lpvalue', entries: m.slice(1, 4), claim: m[4] };
    m = both(t, 'optimization linear program endpoint maximizer for ' + LP, '(x|y|both)');
    if (m) return { kind: 'lpendpoint', entries: m.slice(1, 4), claim: m[4] };
    m = both(t, 'optimization fractional knapsack maximum value for items ' +
             ITEMS + ' and capacity ' + I, C);
    if (m) return { kind: 'knapsack', entries: m.slice(1, 8), claim: m[8] };
    m = both(t, 'optimization minimum value of x\\^2 \\+ y\\^2 subject to x \\+ y = ' + I, C);
    if (m) return { kind: 'constrained', entries: m.slice(1, 2), claim: m[2] };
    return null;
  }

  // Returns truth string, NONCANON, or null (out of scope -> delegate).
  function solve(f) {
    var s;
    if (f.kind === 'vertex' || f.kind === 'extremum' || f.kind === 'gradient') {
      var A = parseEntry(f.entries[0], -9, 9);
      var B = parseEntry(f.entries[1], -9, 9);
      var Cc = parseEntry(f.entries[2], -9, 9);
      if (A === null || B === null || Cc === null || A === 0) return null;
      if (f.kind === 'vertex') {
        s = fmt(rat(-B, 2 * A));
      } else if (f.kind === 'extremum') {
        s = fmt(sub(rat(Cc), rat(B * B, 4 * A)));
      } else {
        if (A < 0) return null;
        var X = parseEntry(f.entries[3], -9, 9);
        var S = parseStep(f.step);
        if (X === null || S === null) return null;
        s = fmt(sub(rat(X), mul(S, rat(2 * A * X + B))));
      }
    } else if (f.kind === 'lpvalue' || f.kind === 'lpendpoint') {
      var P = parseEntry(f.entries[0], 1, 9);
      var Q = parseEntry(f.entries[1], 1, 9);
      var cap = parseEntry(f.entries[2], 1, 20);
      if (P === null || Q === null || cap === null) return null;
      if (f.kind === 'lpendpoint') {
        return P > Q ? 'x' : Q > P ? 'y' : 'both';
      }
      s = String(cap * Math.max(P, Q));
    } else if (f.kind === 'knapsack') {
      var e = f.entries.map(function (tok, i) {
        return parseEntry(tok, 1, i === 6 ? 30 : 20);
      });
      if (e.some(function (v) { return v === null; })) return null;
      var items = [[e[0], e[1]], [e[2], e[3]], [e[4], e[5]]];
      items.sort(function (x, y) { return y[0] * x[1] - x[0] * y[1]; });
      var room = e[6], total = rat(0);
      for (var i = 0; i < items.length && room > 0; i++) {
        var take = Math.min(items[i][1], room);
        total = add(total, rat(items[i][0] * take, items[i][1]));
        room -= take;
      }
      s = fmt(total);
    } else {
      var Ssum = parseEntry(f.entries[0], -20, 20);
      if (Ssum === null) return null;
      s = fmt(rat(Ssum * Ssum, 2));
    }
    return canonClaim(f.claim) ? s : NONCANON;
  }

  function check(text) {
    var f = parse(text);
    var truth = f ? solve(f) : null;
    if (truth === null) {
      if (cap40) return cap40.check(text);
      return { verdict: 'ABSTAIN', kind: null, claimed: null, computed: null, confidence: 0,
        abstainMeter: 100, steps: [], receipt: { verdict: 'ABSTAIN', live_write: false } };
    }
    var ok = f.claim === truth;
    var verdict = ok ? 'ANSWER' : 'REJECT';
    return { verdict: verdict, kind: 'optimization_' + f.kind,
      claimed: String(text).trim(),
      computed: truth === NONCANON ? 'non-canonical numeral' : truth,
      confidence: 100, abstainMeter: 0,
      steps: [ { label: 'Recompute exactly', detail: truth === NONCANON
                   ? 'non-canonical numeral' : truth },
               { label: 'Verdict', detail: verdict + (ok ? ' — consistent'
                 : ' — inconsistent (optimization trap caught)') } ],
      receipt: { verdict: verdict, live_write: false } };
  }
  var api = { check: check, parse: parse, family: 'arena.cap41.optimization', live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaCap41 = api;
})(typeof window !== 'undefined' ? window : globalThis);
