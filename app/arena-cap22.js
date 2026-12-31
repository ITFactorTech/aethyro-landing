// Arena capability 22 — polynomials (pilot tier).
// Prereg: prereg-2026-12-29-arena-cap22-polynomials-router-design.md Arm A.
// Expand/evaluate/add-subtract/derivative/root verification, exact integer
// recompute; claimed polynomial must be canonical (descending degree, no
// zero terms, coefficient 1 omitted) or REJECT. Else delegates arena-cap21.
// live_write=false.
(function (root) {
  'use strict';
  var cap21 = null;
  try { if (typeof require !== 'undefined') cap21 = require('./arena-cap21.js'); } catch (e) { cap21 = null; }
  if (!cap21 && root.ArenaCap21) cap21 = root.ArenaCap21;

  // Parse a polynomial string into coefficients low->high, permissively
  // (any term order, explicit 1 coefficients, zero terms) so non-canonical
  // claims REJECT instead of ABSTAIN. Returns null if unparseable.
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
  function eqPoly(a, b) {
    var x = trim(a), y = trim(b);
    if (x.length !== y.length) return false;
    for (var i = 0; i < x.length; i++) if ((x[i] || 0) !== (y[i] || 0)) return false;
    return true;
  }
  function evalPoly(c, v) {
    var s = 0;
    for (var d = c.length - 1; d >= 0; d--) s = s * v + (c[d] || 0);
    return s;
  }
  // Input polynomial scope: degree <=3, coefficients in [-20,20].
  function inputInScope(c) {
    if (!c || trim(c).length > 4) return false;
    for (var i = 0; i < c.length; i++) if (Math.abs(c[i] || 0) > 20) return false;
    return true;
  }
  // Claimed polynomial: canonical rendering + coefficient equality.
  function claimOk(claimStr, truth) {
    var claim = parsePoly(claimStr);
    if (!claim) return null; // unparseable -> out of scope
    return claimStr.trim() === renderPoly(claim) && eqPoly(claim, truth);
  }

  function parse(text) {
    var t = String(text == null ? '' : text).trim(), m;
    m = t.match(/^(?:the expansion of )?\(x ([+-]) (\d+)\)\(x ([+-]) (\d+)\) (?:=|equals) (.+)$/);
    if (m) return { kind: 'expand',
      a: (m[1] === '-' ? -1 : 1) * (+m[2]), b: (m[3] === '-' ? -1 : 1) * (+m[4]), claim: m[5] };
    m = t.match(/^evaluating (.+) at x equals (-?\d+) gives (-?\d+)$/) ||
        t.match(/^(.+) at x = (-?\d+) equals (-?\d+)$/);
    if (m) return { kind: 'evaluate', poly: m[1], v: +m[2], r: +m[3] };
    m = t.match(/^the (sum|difference) of \((.+)\) and \((.+)\) equals (.+)$/);
    if (m) return { kind: 'addsub', sub: m[1] === 'difference', p: m[2], q: m[3], claim: m[4] };
    m = t.match(/^\((.+)\) ([+-]) \((.+)\) = (.+)$/);
    if (m) return { kind: 'addsub', sub: m[2] === '-', p: m[1], q: m[3], claim: m[4] };
    m = t.match(/^(?:the )?derivative of (.+?) (?:=|equals) (.+)$/);
    if (m) return { kind: 'derivative', poly: m[1], claim: m[2] };
    m = t.match(/^(-?\d+) is a root of the polynomial (.+)$/) ||
        t.match(/^x = (-?\d+) is a root of (.+)$/);
    if (m) return { kind: 'root', r: +m[1], poly: m[2] };
    return null;
  }

  function check(text) {
    var f = parse(text), ok = null, truth = null;
    if (f) {
      if (f.kind === 'expand') {
        if (f.a !== 0 && f.b !== 0 && Math.abs(f.a) <= 12 && Math.abs(f.b) <= 12) {
          var et = [f.a * f.b, f.a + f.b, 1];
          ok = claimOk(f.claim, et); truth = renderPoly(et);
        }
      } else if (f.kind === 'evaluate') {
        var ep = parsePoly(f.poly);
        if (inputInScope(ep) && Math.abs(f.v) <= 9 && Math.abs(f.r) <= 99999 &&
            f.poly.trim() === renderPoly(ep)) {
          var ev = evalPoly(ep, f.v);
          ok = f.r === ev; truth = 'P(' + f.v + ') = ' + ev;
        }
      } else if (f.kind === 'addsub') {
        var p = parsePoly(f.p), q = parsePoly(f.q);
        if (inputInScope(p) && inputInScope(q) &&
            f.p.trim() === renderPoly(p) && f.q.trim() === renderPoly(q)) {
          var len = Math.max(p.length, q.length), sum = [];
          for (var d = 0; d < len; d++) sum.push((p[d] || 0) + (f.sub ? -1 : 1) * (q[d] || 0));
          ok = claimOk(f.claim, sum); truth = renderPoly(sum);
        }
      } else if (f.kind === 'derivative') {
        var dp = parsePoly(f.poly);
        if (inputInScope(dp) && f.poly.trim() === renderPoly(dp)) {
          var deriv = dp.slice(1).map(function (v, i) { return v * (i + 1); });
          if (!deriv.length) deriv = [0];
          ok = claimOk(f.claim, deriv); truth = renderPoly(deriv);
        }
      } else if (f.kind === 'root') {
        var rp = parsePoly(f.poly);
        if (inputInScope(rp) && Math.abs(f.r) <= 12 && f.poly.trim() === renderPoly(rp)) {
          var rv = evalPoly(rp, f.r);
          ok = rv === 0; truth = 'P(' + f.r + ') = ' + rv;
        }
      }
    }
    if (ok === null) {
      if (cap21) return cap21.check(text);
      return { verdict: 'ABSTAIN', kind: null, claimed: null, computed: null, confidence: 0,
        abstainMeter: 100, steps: [], receipt: { verdict: 'ABSTAIN', live_write: false } };
    }
    var verdict = ok ? 'ANSWER' : 'REJECT';
    return { verdict: verdict, kind: 'polynomial_' + f.kind,
      claimed: String(text).trim(), computed: truth, confidence: 100, abstainMeter: 0,
      steps: [ { label: 'Recompute', detail: truth },
               { label: 'Verdict', detail: verdict + (ok ? ' — consistent'
                 : ' — inconsistent (sign/middle-term/derivative/root/canonical trap caught)') } ],
      receipt: { verdict: verdict, live_write: false } };
  }
  var api = { check: check, parse: parse, family: 'arena.cap22.polynomials', live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaCap22 = api;
})(typeof window !== 'undefined' ? window : globalThis);
