// Arena capability 23 — calculus limits (pilot tier).
// Prereg: prereg-2026-12-29-arena-cap23-limits-capture-audit.md Arm A.
// Six bounded limit shapes, exact rational/symbolic recompute; claimed
// value must be canonical (reduced fraction / e^k / does not exist) or
// REJECT. Else delegates arena-cap22. live_write=false.
(function (root) {
  'use strict';
  var cap22 = null;
  try { if (typeof require !== 'undefined') cap22 = require('./arena-cap22.js'); } catch (e) { cap22 = null; }
  if (!cap22 && root.ArenaCap22) cap22 = root.ArenaCap22;

  function parsePoly(s) {
    s = String(s).trim();
    if (!s) return null;
    var norm = s.replace(/\s+/g, '').replace(/\+\-/g, '-').replace(/\-\+/g, '-')
      .replace(/-/g, '+-');
    if (norm.charAt(0) === '+') norm = norm.slice(1);
    if (!norm) return null;
    var parts = norm.split('+'), coeffs = [];
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      if (!p) return null;
      var m = p.match(/^(-?\d*)x(?:\^(\d+))?$/);
      if (m) {
        var coef = m[1] === '' ? 1 : m[1] === '-' ? -1 : parseInt(m[1], 10);
        var deg = m[2] === undefined ? 1 : parseInt(m[2], 10);
        if (deg > 4 || Math.abs(coef) > 99999) return null;
        coeffs[deg] = (coeffs[deg] || 0) + coef;
      } else if (/^-?\d+$/.test(p)) {
        var c = parseInt(p, 10);
        if (Math.abs(c) > 99999) return null;
        coeffs[0] = (coeffs[0] || 0) + c;
      } else return null;
    }
    for (var d = 0; d < coeffs.length; d++) if (coeffs[d] === undefined) coeffs[d] = 0;
    return coeffs;
  }
  function renderPoly(c) {
    var terms = [];
    for (var d = c.length - 1; d >= 0; d--) {
      var v = c[d] || 0; if (!v) continue;
      var mag = Math.abs(v), body;
      if (d === 0) body = String(mag);
      else if (d === 1) body = mag === 1 ? 'x' : mag + 'x';
      else body = mag === 1 ? 'x^' + d : mag + 'x^' + d;
      terms.push({ neg: v < 0, body: body });
    }
    if (!terms.length) return '0';
    return terms.map(function (t, i) {
      return i === 0 ? (t.neg ? '-' : '') + t.body : (t.neg ? ' - ' : ' + ') + t.body;
    }).join('');
  }
  function trim(c) { var r = c.slice(); while (r.length > 1 && !r[r.length - 1]) r.pop(); return r; }
  function evalPoly(c, v) {
    var s = 0;
    for (var d = c.length - 1; d >= 0; d--) s = s * v + (c[d] || 0);
    return s;
  }
  function inputInScope(str) {
    var c = parsePoly(str);
    if (!c || trim(c).length > 4) return null;
    for (var i = 0; i < c.length; i++) if (Math.abs(c[i] || 0) > 20) return null;
    if (String(str).trim() !== renderPoly(c)) return null; // canonical input required
    return c;
  }
  function gcd(a, b) { return b ? gcd(b, a % b) : Math.abs(a); }
  function renderRat(p, q) {
    if (q < 0) { p = -p; q = -q; }
    var g = gcd(p, q) || 1; p /= g; q /= g;
    return q === 1 ? String(p) : p + '/' + q;
  }

  function parse(text) {
    var t = String(text == null ? '' : text).trim(), m;
    m = t.match(/^lim x->(-?\d+) \(\((.+)\)\/\(x ([+-]) (\d+)\)\) = (.+)$/) ||
        t.match(/^the limit as x approaches (-?\d+) of \((.+)\)\/\(x ([+-]) (\d+)\) equals (.+)$/);
    if (m) return { kind: 'removable', a: +m[1], poly: m[2],
      denRoot: (m[3] === '-' ? 1 : -1) * (+m[4]), claim: m[5] };
    m = t.match(/^lim x->inf \(\((.+)\)\/\((.+)\)\) = (.+)$/) ||
        t.match(/^the limit as x approaches infinity of \((.+)\)\/\((.+)\) equals (.+)$/);
    if (m) return { kind: 'infinity', num: m[1], den: m[2], claim: m[3] };
    m = t.match(/^lim x->inf \(1 ([+-]) (\d+)\/x\)\^x = (.+)$/) ||
        t.match(/^the limit as x approaches infinity of \(1 ([+-]) (\d+)\/x\)\^x equals (.+)$/);
    if (m) return { kind: 'exp', k: (m[1] === '-' ? -1 : 1) * (+m[2]), claim: m[3] };
    m = t.match(/^lim x->0 sin\((-?\d*)x\)\/x = (-?\d+)$/) ||
        t.match(/^the limit as x approaches 0 of sin\((-?\d*)x\)\/x equals (-?\d+)$/);
    if (m) return { kind: 'sin', k: m[1] === '' ? 1 : m[1] === '-' ? -1 : +m[1], r: +m[2] };
    m = t.match(/^lim x->0 \(1 - cos\((\d*)x\)\)\/x\^2 = (.+)$/);
    if (m) return { kind: 'cos', k: m[1] === '' ? 1 : +m[1], claim: m[2] };
    m = t.match(/^lim x->(-?\d+) \((.+)\) = (-?\d+)$/) ||
        t.match(/^the limit as x approaches (-?\d+) of \((.+)\) equals (-?\d+)$/);
    if (m) return { kind: 'poly', a: +m[1], poly: m[2], r: +m[3] };
    return null;
  }

  function check(text) {
    var f = parse(text), ok = null, truth = null;
    if (f) {
      if (f.kind === 'poly') {
        var pc = inputInScope(f.poly);
        if (pc && Math.abs(f.a) <= 9 && Math.abs(f.r) <= 99999) {
          var pv = evalPoly(pc, f.a);
          ok = f.r === pv; truth = String(pv);
        }
      } else if (f.kind === 'removable') {
        var rc = inputInScope(f.poly);
        if (rc && f.denRoot === f.a && Math.abs(f.a) <= 9 &&
            trim(rc).length >= 3 && evalPoly(rc, f.a) === 0 &&
            /^-?\d+$/.test(f.claim.trim())) {
          var deriv = rc.slice(1).map(function (v, i) { return v * (i + 1); });
          var rv = evalPoly(deriv, f.a);
          ok = (+f.claim) === rv; truth = String(rv);
        }
      } else if (f.kind === 'infinity') {
        var num = inputInScope(f.num), den = inputInScope(f.den);
        if (num && den && trim(num).length >= 2 && trim(den).length >= 2) {
          var dn = trim(num).length - 1, dd = trim(den).length - 1;
          truth = dn < dd ? '0' : dn === dd ? renderRat(num[dn], den[dd]) : 'does not exist';
          ok = f.claim.trim() === truth;
        }
      } else if (f.kind === 'sin') {
        if (f.k !== 0 && Math.abs(f.k) <= 12) {
          ok = f.r === f.k; truth = String(f.k);
        }
      } else if (f.kind === 'cos') {
        if (f.k >= 1 && f.k <= 12) {
          truth = renderRat(f.k * f.k, 2);
          ok = f.claim.trim() === truth;
        }
      } else if (f.kind === 'exp') {
        if (f.k !== 0 && Math.abs(f.k) <= 9) {
          truth = f.k === 1 ? 'e' : 'e^' + f.k;
          ok = f.claim.trim() === truth;
        }
      }
    }
    if (ok === null) {
      if (cap22) return cap22.check(text);
      return { verdict: 'ABSTAIN', kind: null, claimed: null, computed: null, confidence: 0,
        abstainMeter: 100, steps: [], receipt: { verdict: 'ABSTAIN', live_write: false } };
    }
    var verdict = ok ? 'ANSWER' : 'REJECT';
    return { verdict: verdict, kind: 'limit_' + f.kind,
      claimed: String(text).trim(), computed: truth, confidence: 100, abstainMeter: 0,
      steps: [ { label: 'Recompute limit', detail: truth },
               { label: 'Verdict', detail: verdict + (ok ? ' — consistent'
                 : ' — inconsistent (substitution/degree/ratio/standard-limit/canonical trap caught)') } ],
      receipt: { verdict: verdict, live_write: false } };
  }
  var api = { check: check, parse: parse, family: 'arena.cap23.calculus_limits', live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaCap23 = api;
})(typeof window !== 'undefined' ? window : globalThis);
