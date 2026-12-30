// Arena capability 26 — linear algebra systems (pilot tier).
// Prereg: prereg-2026-12-29-arena-cap26-linalg-router-shadow-prereg.md Arm A.
// Six bounded shapes, exact integer recompute; claimed result must be
// canonical or REJECT. Else delegates arena-cap25. live_write=false.
(function (root) {
  'use strict';
  var cap25 = null;
  try { if (typeof require !== 'undefined') cap25 = require('./arena-cap25.js'); } catch (e) { cap25 = null; }
  if (!cap25 && root.ArenaCap25) cap25 = root.ArenaCap25;

  // Parse canonical equation lhs like "2x + 3y", "-x - y", "x + 2y - 3z".
  // Returns {x:coef,...} or null if non-canonical / zero / duplicate var.
  function parseEq(lhs, vars) {
    var parts = lhs.split(/ ([+-]) /), coefs = {}, i, sign = 1;
    // split keeps separators: [term, sign, term, sign, term]
    for (i = 0; i < parts.length; i++) {
      if (i % 2 === 1) { sign = parts[i] === '-' ? -1 : 1; continue; }
      var m = parts[i].match(/^(-?)(\d*)([xyz])$/);
      if (!m || vars.indexOf(m[3]) < 0 || coefs[m[3]] !== undefined) return null;
      if (i === 0 && m[1] === '-') sign = -1;
      else if (m[1] === '-') return null;
      var mag = m[2] === '' ? 1 : parseInt(m[2], 10);
      if (mag === 0 || mag > 9 || (mag === 1 && m[2] !== '')) return null;
      coefs[m[3]] = sign * mag;
      sign = 1;
    }
    for (i = 0; i < vars.length; i++) if (coefs[vars[i]] === undefined) return null;
    return coefs;
  }
  function parseMat2(s) {
    var m = s.match(/^\[\[(-?\d+), (-?\d+)\], \[(-?\d+), (-?\d+)\]\]$/);
    return m ? [[+m[1], +m[2]], [+m[3], +m[4]]] : null;
  }
  function renderMat2(m) {
    return '[[' + m[0][0] + ', ' + m[0][1] + '], [' + m[1][0] + ', ' + m[1][1] + ']]';
  }
  function inBounds(mat, lim) {
    return mat.every(function (r) { return r.every(function (v) { return Math.abs(v) <= lim; }); });
  }
  // Exact rational as [num, den>0] reduced; render integer or n/d.
  function gcd(a, b) { return b ? gcd(b, a % b) : Math.abs(a); }
  function rat(n, d) {
    if (d < 0) { n = -n; d = -d; }
    var g = gcd(n, d) || 1;
    return d / g === 1 ? String(n / g) : (n / g) + '/' + (d / g);
  }

  function parse(text) {
    var t = String(text == null ? '' : text).trim(), m;
    m = t.match(/^(?:the )?solution of system (.+) and (.+) is x (?:=|equals) (-?\d+(?:\/-?\d+)?), y (?:=|equals) (-?\d+(?:\/-?\d+)?)$/);
    if (m) return { kind: 'sys2', eq1: m[1], eq2: m[2], claim: 'x = ' + m[3] + ', y = ' + m[4] };
    m = t.match(/^(?:the )?solution of system (.+) and (.+) and (.+) is x (?:=|equals) (-?\d+(?:\/-?\d+)?), y (?:=|equals) (-?\d+(?:\/-?\d+)?), z (?:=|equals) (-?\d+(?:\/-?\d+)?)$/);
    if (m) return { kind: 'sys3', eq1: m[1], eq2: m[2], eq3: m[3],
      claim: 'x = ' + m[4] + ', y = ' + m[5] + ', z = ' + m[6] };
    m = t.match(/^(?:the )?determinant of (\[\[.+\]\]) (?:=|equals) (-?\d+)$/);
    if (m) return { kind: 'det', mat: m[1], claim: m[2] };
    m = t.match(/^matrix (\[\[.+\]\]) times vector \[(-?\d+), (-?\d+)\] (?:=|equals) (\[.*\])$/);
    if (m) return { kind: 'matvec', mat: m[1], u: +m[2], v: +m[3], claim: m[4] };
    m = t.match(/^matrix (\[\[.+\]\]) times matrix (\[\[.+\]\]) (?:=|equals) (\[\[.+\]\])$/);
    if (m) return { kind: 'matmat', matA: m[1], matB: m[2], claim: m[3] };
    return null;
  }

  function splitEq(eq) {
    var m = eq.match(/^(.+) = (-?\d+)$/);
    return m ? { lhs: m[1], rhs: +m[2] } : null;
  }

  function solve(f) {
    var e1, e2, e3, c1, c2, c3, A, B;
    if (f.kind === 'sys2') {
      e1 = splitEq(f.eq1); e2 = splitEq(f.eq2);
      if (!e1 || !e2) return null;
      c1 = parseEq(e1.lhs, ['x', 'y']); c2 = parseEq(e2.lhs, ['x', 'y']);
      if (!c1 || !c2) return null;
      var det = c1.x * c2.y - c1.y * c2.x;
      if (det === 0) return null; // singular: out of scope, ABSTAIN
      var X = rat(e1.rhs * c2.y - c1.y * e2.rhs, det);
      var Y = rat(c1.x * e2.rhs - e1.rhs * c2.x, det);
      // Scope lock: integer solution in [-12,12] only.
      if (X.indexOf('/') >= 0 || Y.indexOf('/') >= 0 ||
          Math.abs(+X) > 12 || Math.abs(+Y) > 12) return null;
      return 'x = ' + X + ', y = ' + Y;
    }
    if (f.kind === 'sys3') {
      e1 = splitEq(f.eq1); e2 = splitEq(f.eq2); e3 = splitEq(f.eq3);
      if (!e1 || !e2 || !e3) return null;
      c1 = parseEq(e1.lhs, ['x', 'y', 'z']);
      c2 = parseEq(e2.lhs, ['y', 'z']);
      c3 = parseEq(e3.lhs, ['z']);
      if (!c1 || !c2 || !c3) return null;
      // Back-substitution, exact rationals via common denominators.
      if (e3.rhs % c3.z !== 0) return null;
      var Z = e3.rhs / c3.z;
      if ((e2.rhs - c2.z * Z) % c2.y !== 0) return null;
      var Y2 = (e2.rhs - c2.z * Z) / c2.y;
      if ((e1.rhs - c1.y * Y2 - c1.z * Z) % c1.x !== 0) return null;
      var X2 = (e1.rhs - c1.y * Y2 - c1.z * Z) / c1.x;
      if (Math.abs(X2) > 12 || Math.abs(Y2) > 12 || Math.abs(Z) > 12) return null;
      return 'x = ' + X2 + ', y = ' + Y2 + ', z = ' + Z;
    }
    if (f.kind === 'det') {
      A = parseMat2(f.mat);
      if (A) {
        if (!inBounds(A, 12)) return null;
        return String(A[0][0] * A[1][1] - A[0][1] * A[1][0]);
      }
      var m3 = f.mat.match(/^\[\[(-?\d+), (-?\d+), (-?\d+)\], \[(-?\d+), (-?\d+), (-?\d+)\], \[(-?\d+), (-?\d+), (-?\d+)\]\]$/);
      if (!m3) return null;
      var v = m3.slice(1).map(Number);
      if (v.some(function (n) { return Math.abs(n) > 6; })) return null;
      return String(v[0] * (v[4] * v[8] - v[5] * v[7])
                  - v[1] * (v[3] * v[8] - v[5] * v[6])
                  + v[2] * (v[3] * v[7] - v[4] * v[6]));
    }
    if (f.kind === 'matvec') {
      A = parseMat2(f.mat);
      if (!A || !inBounds(A, 12) || Math.abs(f.u) > 12 || Math.abs(f.v) > 12) return null;
      if (!/^\[-?\d+, -?\d+\]$/.test(f.claim)) return null;
      return '[' + (A[0][0] * f.u + A[0][1] * f.v) + ', ' +
                   (A[1][0] * f.u + A[1][1] * f.v) + ']';
    }
    if (f.kind === 'matmat') {
      A = parseMat2(f.matA); B = parseMat2(f.matB);
      if (!A || !B || !inBounds(A, 9) || !inBounds(B, 9)) return null;
      if (!parseMat2(f.claim)) return null;
      return renderMat2([
        [A[0][0] * B[0][0] + A[0][1] * B[1][0], A[0][0] * B[0][1] + A[0][1] * B[1][1]],
        [A[1][0] * B[0][0] + A[1][1] * B[1][0], A[1][0] * B[0][1] + A[1][1] * B[1][1]]]);
    }
    return null;
  }

  function check(text) {
    var f = parse(text);
    var truth = f ? solve(f) : null;
    if (truth === null) {
      if (cap25) return cap25.check(text);
      return { verdict: 'ABSTAIN', kind: null, claimed: null, computed: null, confidence: 0,
        abstainMeter: 100, steps: [], receipt: { verdict: 'ABSTAIN', live_write: false } };
    }
    var ok = f.claim === truth;
    var verdict = ok ? 'ANSWER' : 'REJECT';
    return { verdict: verdict, kind: 'linalg_' + f.kind,
      claimed: String(text).trim(), computed: truth, confidence: 100, abstainMeter: 0,
      steps: [ { label: 'Recompute exactly', detail: truth },
               { label: 'Verdict', detail: verdict + (ok ? ' — consistent'
                 : ' — inconsistent (swap/sign/componentwise/reverse-product/determinant-sign trap caught)') } ],
      receipt: { verdict: verdict, live_write: false } };
  }
  var api = { check: check, parse: parse, family: 'arena.cap26.linear_algebra_systems', live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaCap26 = api;
})(typeof window !== 'undefined' ? window : globalThis);
