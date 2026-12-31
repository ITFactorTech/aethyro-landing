// Arena capability 25 — differential equations (pilot tier).
// Prereg: prereg-2026-12-29-arena-cap25-diffeq-multidecider.md Arm A.
// Six bounded DE shapes, exact canonical solution recompute; claimed
// solution must be canonical (C / C1,C2 / +C / IVP coefficient / term
// order) or REJECT. Else delegates arena-cap24. live_write=false.
(function (root) {
  'use strict';
  var cap24 = null;
  try { if (typeof require !== 'undefined') cap24 = require('./arena-cap24.js'); } catch (e) { cap24 = null; }
  if (!cap24 && root.ArenaCap24) cap24 = root.ArenaCap24;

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
  function gcd(a, b) { return b ? gcd(b, a % b) : Math.abs(a); }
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
  function expArg(k) { return k === 1 ? 'x' : k === -1 ? '-x' : k + 'x'; }
  function coefYVal(s) { return s === 'y' ? 1 : s === '-y' ? -1 : parseInt(s, 10); }

  function parse(text) {
    var t = String(text == null ? '' : text).trim();
    var m = t.match(/^(?:the )?solution of (.+) is y (?:=|equals) (.+)$/);
    if (!m) return null;
    var eq = m[1], claim = m[2], e;
    e = eq.match(/^dy\/dx = (-?\d*y|-y|y) with y\(0\) = (-?\d+)$/);
    if (e) return { kind: 'ivp', k: coefYVal(e[1]), A: +e[2], claim: claim };
    e = eq.match(/^dy\/dx = (-?\d*y|-y|y)$/);
    if (e) return { kind: 'expgrowth', k: coefYVal(e[1]), claim: claim };
    e = eq.match(/^dy\/dx = \((.+)\)$/);
    if (e) return { kind: 'poly', poly: e[1], claim: claim };
    e = eq.match(/^dy\/dx = (-?\d+)$/);
    if (e) return { kind: 'const', k: +e[1], claim: claim };
    e = eq.match(/^y'' - (?:(\d+)y|y) = 0$/);
    if (e) return { kind: 'secondexp', a2: e[1] === undefined ? 1 : +e[1], claim: claim };
    e = eq.match(/^y'' \+ (?:(\d+)y|y) = 0$/);
    if (e) return { kind: 'secondtrig', a2: e[1] === undefined ? 1 : +e[1], claim: claim };
    return null;
  }

  function check(text) {
    var f = parse(text), ok = null, truth = null;
    if (f) {
      var claim = f.claim.trim();
      if (f.kind === 'poly') {
        var pc = parsePoly(f.poly);
        if (pc && trim(pc).length >= 2 && trim(pc).length <= 4 &&
            String(f.poly).trim() === renderPoly(pc) &&
            pc.every(function (v) { return Math.abs(v || 0) <= 20; }) &&
            /^[0-9x^()\/ +\-]+( \+ C)?$/.test(claim)) {
          truth = renderAntideriv(pc) + ' + C';
          ok = claim === truth;
        }
      } else if (/^[0-9a-zA-Z^() +\-]+$/.test(claim)) {
        if (f.kind === 'expgrowth') {
          if (f.k !== 0 && Math.abs(f.k) <= 12) {
            truth = 'C e^(' + expArg(f.k) + ')';
            ok = claim === truth;
          }
        } else if (f.kind === 'const') {
          if (f.k !== 0 && Math.abs(f.k) <= 20) {
            truth = f.k === 1 ? 'x + C' : f.k === -1 ? '-x + C' : f.k + 'x + C';
            ok = claim === truth;
          }
        } else if (f.kind === 'secondexp' || f.kind === 'secondtrig') {
          var a = Math.sqrt(f.a2);
          if (Number.isInteger(a) && a >= 1 && a <= 9) {
            truth = f.kind === 'secondexp'
              ? 'C1 e^(' + expArg(a) + ') + C2 e^(' + expArg(-a) + ')'
              : 'C1 cos(' + expArg(a) + ') + C2 sin(' + expArg(a) + ')';
            ok = claim === truth;
          }
        } else if (f.kind === 'ivp') {
          if (f.k !== 0 && Math.abs(f.k) <= 9 && f.A !== 0 && Math.abs(f.A) <= 20) {
            truth = (f.A === 1 ? '' : f.A === -1 ? '-' : f.A) + 'e^(' + expArg(f.k) + ')';
            ok = claim === truth;
          }
        }
      }
    }
    if (ok === null) {
      if (cap24) return cap24.check(text);
      return { verdict: 'ABSTAIN', kind: null, claimed: null, computed: null, confidence: 0,
        abstainMeter: 100, steps: [], receipt: { verdict: 'ABSTAIN', live_write: false } };
    }
    var verdict = ok ? 'ANSWER' : 'REJECT';
    return { verdict: verdict, kind: 'diffeq_' + f.kind,
      claimed: String(text).trim(), computed: truth, confidence: 100, abstainMeter: 0,
      steps: [ { label: 'Recompute solution', detail: 'y = ' + truth },
               { label: 'Verdict', detail: verdict + (ok ? ' — consistent'
                 : ' — inconsistent (missing C/C1/C2/+C, sign, root, IVP coefficient, canonical-order trap caught)') } ],
      receipt: { verdict: verdict, live_write: false } };
  }
  var api = { check: check, parse: parse, family: 'arena.cap25.differential_equations', live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaCap25 = api;
})(typeof window !== 'undefined' ? window : globalThis);
