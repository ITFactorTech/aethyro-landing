// Arena capability 24 — integrals (pilot tier).
// Prereg: prereg-2026-12-29-arena-cap24-integrals-specificity.md Arm A.
// Six bounded integral shapes, exact rational/symbolic recompute; claimed
// value must be canonical (reduced rational / canonical antiderivative
// with + C / ln|x| / e^(kx) coefficient / trig coefficient) or REJECT.
// Else delegates arena-cap23. live_write=false.
(function (root) {
  'use strict';
  var cap23 = null;
  try { if (typeof require !== 'undefined') cap23 = require('./arena-cap23.js'); } catch (e) { cap23 = null; }
  if (!cap23 && root.ArenaCap23) cap23 = root.ArenaCap23;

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
  function inputInScope(str, minDeg) {
    var c = parsePoly(str);
    if (!c || trim(c).length > 4 || trim(c).length - 1 < minDeg) return null;
    for (var i = 0; i < c.length; i++) if (Math.abs(c[i] || 0) > 20) return null;
    if (String(str).trim() !== renderPoly(c)) return null; // canonical input required
    if (trim(c).length === 1 && !c[0]) return null; // zero integrand out of scope
    return c;
  }
  function gcd(a, b) { return b ? gcd(b, a % b) : Math.abs(a); }
  function renderRat(p, q) {
    if (q < 0) { p = -p; q = -q; }
    var g = gcd(p, q) || 1; p /= g; q /= g;
    return q === 1 ? String(p) : p + '/' + q;
  }
  function renderAntideriv(c) {
    var terms = [];
    for (var d = c.length - 1; d >= 0; d--) {
      var v = c[d] || 0; if (!v) continue;
      var g = gcd(v, d + 1) || 1, p = v / g, q = (d + 1) / g, deg = d + 1;
      var mag = Math.abs(p), coef, body;
      coef = q === 1 ? (mag === 1 ? '' : String(mag)) : '(' + mag + '/' + q + ')';
      body = deg === 1 ? coef + 'x' : coef + 'x^' + deg;
      terms.push({ neg: p < 0, body: body });
    }
    if (!terms.length) return '0';
    return terms.map(function (t, i) {
      return i === 0 ? (t.neg ? '-' : '') + t.body : (t.neg ? ' - ' : ' + ') + t.body;
    }).join('');
  }

  function parse(text) {
    var t = String(text == null ? '' : text).trim(), m;
    m = t.match(/^integral from (-?\d+) to (-?\d+) of \((.+)\) dx = (.+)$/) ||
        t.match(/^the integral from (-?\d+) to (-?\d+) of \((.+)\) dx equals (.+)$/);
    if (m) return { kind: 'defpoly', a: +m[1], b: +m[2], poly: m[3], claim: m[4] };
    m = t.match(/^integral from 0 to pi of (sin|cos)\((-?\d*)x\) dx = (.+)$/) ||
        t.match(/^the integral from 0 to pi of (sin|cos)\((-?\d*)x\) dx equals (.+)$/);
    if (m) return { kind: 'deftrig', fn: m[1],
      k: m[2] === '' ? 1 : m[2] === '-' ? -1 : +m[2], claim: m[3] };
    m = t.match(/^integral of \((-?\d+)\/x\) dx = (.+)$/);
    if (m) return { kind: 'invx', k: +m[1], claim: m[2] };
    m = t.match(/^integral of e\^\((-?\d*)x\) dx = (.+)$/);
    if (m) return { kind: 'exp', k: m[1] === '' ? 1 : m[1] === '-' ? -1 : +m[1], claim: m[2] };
    m = t.match(/^integral of (sin|cos)\((-?\d*)x\) dx = (.+)$/);
    if (m) return { kind: 'trigindef', fn: m[1],
      k: m[2] === '' ? 1 : m[2] === '-' ? -1 : +m[2], claim: m[3] };
    m = t.match(/^integral of \((.+)\) dx = (.+)$/) ||
        t.match(/^the indefinite integral of \((.+)\) dx equals (.+)$/);
    if (m) return { kind: 'indefpoly', poly: m[1], claim: m[2] };
    return null;
  }

  function check(text) {
    var f = parse(text), ok = null, truth = null;
    if (f) {
      if (f.kind === 'defpoly') {
        var pc = inputInScope(f.poly, 1);
        if (pc && Math.abs(f.a) <= 9 && Math.abs(f.b) <= 9 && f.a !== f.b) {
          var num = 0;
          for (var d = 0; d < pc.length; d++)
            num += (pc[d] || 0) * (12 / (d + 1)) *
              (Math.pow(f.b, d + 1) - Math.pow(f.a, d + 1));
          truth = renderRat(num, 12);
          ok = f.claim.trim() === truth;
        }
      } else if (f.kind === 'indefpoly') {
        var ic = inputInScope(f.poly, 0);
        if (ic && /^[0-9x^()\/ +\-]+( \+ C)?$/.test(f.claim.trim())) {
          truth = renderAntideriv(ic) + ' + C';
          ok = f.claim.trim() === truth;
        }
      } else if (f.kind === 'invx') {
        if (f.k !== 0 && Math.abs(f.k) <= 12) {
          truth = f.k === 1 ? 'ln|x| + C' : f.k === -1 ? '-ln|x| + C'
            : f.k + ' ln|x| + C';
          ok = f.claim.trim() === truth;
        }
      } else if (f.kind === 'exp') {
        if (f.k !== 0 && Math.abs(f.k) <= 9) {
          truth = f.k === 1 ? 'e^(x) + C' : f.k === -1 ? '-e^(-x) + C'
            : f.k > 0 ? '(1/' + f.k + ')e^(' + f.k + 'x) + C'
            : '-(1/' + (-f.k) + ')e^(' + f.k + 'x) + C';
          ok = f.claim.trim() === truth;
        }
      } else if (f.kind === 'trigindef') {
        if (f.k >= 1 && f.k <= 12) {
          var arg = f.k === 1 ? 'x' : f.k + 'x';
          truth = f.fn === 'sin'
            ? (f.k === 1 ? '-cos(x) + C' : '-(1/' + f.k + ')cos(' + arg + ') + C')
            : (f.k === 1 ? 'sin(x) + C' : '(1/' + f.k + ')sin(' + arg + ') + C');
          ok = f.claim.trim() === truth;
        }
      } else if (f.kind === 'deftrig') {
        if (f.k >= 1 && f.k <= 12) {
          truth = f.fn === 'sin' && f.k % 2 === 1 ? renderRat(2, f.k) : '0';
          ok = f.claim.trim() === truth;
        }
      }
    }
    if (ok === null) {
      if (cap23) return cap23.check(text);
      return { verdict: 'ABSTAIN', kind: null, claimed: null, computed: null, confidence: 0,
        abstainMeter: 100, steps: [], receipt: { verdict: 'ABSTAIN', live_write: false } };
    }
    var verdict = ok ? 'ANSWER' : 'REJECT';
    return { verdict: verdict, kind: 'integral_' + f.kind,
      claimed: String(text).trim(), computed: truth, confidence: 100, abstainMeter: 0,
      steps: [ { label: 'Recompute integral', detail: truth },
               { label: 'Verdict', detail: verdict + (ok ? ' — consistent'
                 : ' — inconsistent (missing +C/abs, derivative, coefficient, parity, bound-swap, canonical trap caught)') } ],
      receipt: { verdict: verdict, live_write: false } };
  }
  var api = { check: check, parse: parse, family: 'arena.cap24.integrals', live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaCap24 = api;
})(typeof window !== 'undefined' ? window : globalThis);
