// Arena capability 40 — game theory (pilot).
// Prereg: prereg-2026-12-29-arena-cap40-game-theory.md
// Seven bounded 2x2 shapes, exact integer/rational recompute;
// canonical claim or REJECT. Else delegates arena-cap39.
// live_write=false.
(function (root) {
  'use strict';
  var cap39 = null;
  try { if (typeof require !== 'undefined') cap39 = require('./arena-cap39.js'); } catch (e) { cap39 = null; }
  if (!cap39 && root.ArenaCap39) cap39 = root.ArenaCap39;

  var NONCANON = '__noncanonical__';
  function gcd(a, b) { return b ? gcd(b, a % b) : Math.abs(a); }
  function rat(n, d) { d = d || 1; if (d < 0) { n = -n; d = -d; }
    var g = gcd(n, d) || 1; return [n / g, d / g]; }
  function add(x, y) { return rat(x[0] * y[1] + y[0] * x[1], x[1] * y[1]); }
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

  var C = '(-?[0-9]+(?:\\/[0-9]+)?)';
  var I = '(-?[0-9]+)';
  var PAIR = '\\(' + I + ', ' + I + '\\)';
  var BIMAT = '\\[\\[' + PAIR + ', ' + PAIR + '\\], \\[' + PAIR + ', ' + PAIR + '\\]\\]';
  var MAT = '\\[\\[' + I + ', ' + I + '\\], \\[' + I + ', ' + I + '\\]\\]';
  function both(t, body, claim) {
    return t.match(new RegExp('^' + body + ' = ' + claim + '$')) ||
           t.match(new RegExp('^the ' + body + ' equals ' + claim + '$'));
  }
  function parse(text) {
    var t = String(text == null ? '' : text).trim(), m;
    m = both(t, 'game Nash equilibrium count for bimatrix ' + BIMAT, C);
    if (m) return { kind: 'nash', entries: m.slice(1, 9), claim: m[9] };
    m = both(t, 'game strictly dominant strategy for row player in bimatrix ' + BIMAT,
             '(Top|Bottom|none)');
    if (m) return { kind: 'domrow', entries: m.slice(1, 9), claim: m[9] };
    m = both(t, 'game strictly dominant strategy for column player in bimatrix ' + BIMAT,
             '(Left|Right|none)');
    if (m) return { kind: 'domcol', entries: m.slice(1, 9), claim: m[9] };
    m = both(t, 'zero-sum game (maximin|minimax) value for payoff matrix ' + MAT, C);
    if (m) return { kind: m[1], entries: m.slice(2, 6), claim: m[6] };
    m = both(t, 'zero-sum game optimal probability row player plays Top for payoff matrix ' + MAT, C);
    if (m) return { kind: 'mixed', entries: m.slice(1, 5), claim: m[5] };
    m = both(t, 'zero-sum game value for payoff matrix ' + MAT, C);
    if (m) return { kind: 'value', entries: m.slice(1, 5), claim: m[5] };
    return null;
  }

  // Returns truth string, NONCANON, or null (out of scope -> delegate).
  function solve(f) {
    var s;
    if (f.kind === 'nash' || f.kind === 'domrow' || f.kind === 'domcol') {
      var e = f.entries.map(function (tok) { return parseEntry(tok, -5, 5); });
      if (e.some(function (v) { return v === null; })) return null;
      // B[i][j] = [rowPayoff, colPayoff]
      var B = [[[e[0], e[1]], [e[2], e[3]]], [[e[4], e[5]], [e[6], e[7]]]];
      if (f.kind === 'nash') {
        var count = 0;
        for (var i = 0; i < 2; i++) for (var j = 0; j < 2; j++) {
          if (B[i][j][0] >= B[1 - i][j][0] && B[i][j][1] >= B[i][1 - j][1]) count++;
        }
        s = String(count);
      } else if (f.kind === 'domrow') {
        s = (B[0][0][0] > B[1][0][0] && B[0][1][0] > B[1][1][0]) ? 'Top'
          : (B[1][0][0] > B[0][0][0] && B[1][1][0] > B[0][1][0]) ? 'Bottom' : 'none';
        return s;
      } else {
        s = (B[0][0][1] > B[0][1][1] && B[1][0][1] > B[1][1][1]) ? 'Left'
          : (B[0][1][1] > B[0][0][1] && B[1][1][1] > B[1][0][1]) ? 'Right' : 'none';
        return s;
      }
    } else {
      var v = f.entries.map(function (tok) { return parseEntry(tok, -9, 9); });
      if (v.some(function (x) { return x === null; })) return null;
      var a = v[0], b = v[1], c = v[2], d = v[3];
      var maximin = Math.max(Math.min(a, b), Math.min(c, d));
      var minimax = Math.min(Math.max(a, c), Math.max(b, d));
      if (f.kind === 'maximin') {
        s = String(maximin);
      } else if (f.kind === 'minimax') {
        s = String(minimax);
      } else {
        // Mixed/value shapes are in scope only with no saddle point.
        if (!(maximin < minimax)) return null;
        var p = rat(d - c, a - b - c + d);
        if (f.kind === 'mixed') {
          s = fmt(p);
        } else {
          s = fmt(add(mul(p, rat(a)), mul(rat(p[1] - p[0], p[1]), rat(c))));
        }
      }
    }
    return canonClaim(f.claim) ? s : NONCANON;
  }

  function check(text) {
    var f = parse(text);
    var truth = f ? solve(f) : null;
    if (truth === null) {
      if (cap39) return cap39.check(text);
      return { verdict: 'ABSTAIN', kind: null, claimed: null, computed: null, confidence: 0,
        abstainMeter: 100, steps: [], receipt: { verdict: 'ABSTAIN', live_write: false } };
    }
    var ok = f.claim === truth;
    var verdict = ok ? 'ANSWER' : 'REJECT';
    return { verdict: verdict, kind: 'game_' + f.kind,
      claimed: String(text).trim(),
      computed: truth === NONCANON ? 'non-canonical numeral' : truth,
      confidence: 100, abstainMeter: 0,
      steps: [ { label: 'Recompute exactly', detail: truth === NONCANON
                   ? 'non-canonical numeral' : truth },
               { label: 'Verdict', detail: verdict + (ok ? ' — consistent'
                 : ' — inconsistent (game trap caught)') } ],
      receipt: { verdict: verdict, live_write: false } };
  }
  var api = { check: check, parse: parse, family: 'arena.cap40.game_theory', live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaCap40 = api;
})(typeof window !== 'undefined' ? window : globalThis);
