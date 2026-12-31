// Arena capability 21 — modular arithmetic (pilot tier).
// Prereg: prereg-2026-12-29-arena-compose5-cap21-modular.md Arm B.
// Canonical residue in [0,m-1] required; mathematical mod for negatives;
// inverse exists iff gcd(a,m)=1. Else delegates arena-compose5.
// live_write=false.
(function (root) {
  'use strict';
  var compose5 = null;
  try { if (typeof require !== 'undefined') compose5 = require('./arena-compose5.js'); } catch (e) { compose5 = null; }
  if (!compose5 && root.ArenaCompose5) compose5 = root.ArenaCompose5;
  function mod(a, m) { return ((a % m) + m) % m; }
  function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); return b ? gcd(b, a % b) : a; }
  function parse(text) {
    var t = String(text == null ? '' : text).trim(), m;
    m = t.match(/^(-?\d+) mod (\d+) = (-?\d+)$/) ||
        t.match(/^(-?\d+) modulo (\d+) equals (-?\d+)$/);
    if (m) return { kind: 'remainder', a: +m[1], m: +m[2], r: +m[3] };
    m = t.match(/^(-?\d+) congruent (-?\d+) \(mod (\d+)\)$/) ||
        t.match(/^(-?\d+) is congruent to (-?\d+) modulo (\d+)$/);
    if (m) return { kind: 'congruence', a: +m[1], b: +m[2], m: +m[3] };
    m = t.match(/^\((-?\d+) ([+*]) (-?\d+)\) mod (\d+) = (-?\d+)$/);
    if (m) return { kind: m[2] === '+' ? 'add' : 'multiply', a: +m[1], b: +m[3], m: +m[4], r: +m[5] };
    m = t.match(/^the (sum|product) of (-?\d+) and (-?\d+) modulo (\d+) equals (-?\d+)$/);
    if (m) return { kind: m[1] === 'sum' ? 'add' : 'multiply', a: +m[2], b: +m[3], m: +m[4], r: +m[5] };
    m = t.match(/^inverse of (-?\d+) modulo (\d+) = (-?\d+)$/) ||
        t.match(/^the modular inverse of (-?\d+) modulo (\d+) is (-?\d+)$/);
    if (m) return { kind: 'inverse', a: +m[1], m: +m[2], r: +m[3] };
    return null;
  }
  function inScope(f) {
    if (!f || f.m < 2 || f.m > 97) return false;
    if (Math.abs(f.a) > 9999) return false;
    if (f.b !== undefined && Math.abs(f.b) > 9999) return false;
    if (f.r !== undefined && Math.abs(f.r) > 9999) return false;
    return true;
  }
  function check(text) {
    var f = parse(text);
    if (!inScope(f)) {
      if (compose5) return compose5.check(text);
      return { verdict: 'ABSTAIN', kind: null, claimed: null, computed: null, confidence: 0,
        abstainMeter: 100, steps: [], receipt: { verdict: 'ABSTAIN', live_write: false } };
    }
    var ok, truth;
    if (f.kind === 'congruence') {
      ok = mod(f.a, f.m) === mod(f.b, f.m);
      truth = f.a + ' mod ' + f.m + ' = ' + mod(f.a, f.m) + ', ' + f.b + ' mod ' + f.m + ' = ' + mod(f.b, f.m);
    } else if (f.kind === 'inverse') {
      var exists = gcd(f.a, f.m) === 1;
      ok = exists && f.r >= 0 && f.r < f.m && mod(f.a * f.r, f.m) === 1;
      truth = exists ? 'inverse exists, canonical residue in [0,' + (f.m - 1) + ']'
        : 'no inverse: gcd(' + f.a + ',' + f.m + ') != 1';
    } else {
      var val = f.kind === 'remainder' ? f.a : f.kind === 'add' ? f.a + f.b : f.a * f.b;
      var r = mod(val, f.m);
      ok = f.r === r; // canonical only; r+m or r-m REJECT
      truth = 'canonical residue ' + r + ' (mod ' + f.m + ')';
    }
    var verdict = ok ? 'ANSWER' : 'REJECT';
    return { verdict: verdict, kind: 'modular_' + f.kind,
      claimed: String(text).trim(), computed: truth, confidence: 100, abstainMeter: 0,
      steps: [ { label: 'Recompute', detail: truth },
               { label: 'Verdict', detail: verdict + (ok ? ' — consistent'
                 : ' — inconsistent (canonical/negative-mod/inverse trap caught)') } ],
      receipt: { verdict: verdict, live_write: false } };
  }
  var api = { check: check, parse: parse, family: 'arena.cap21.modular_arithmetic', live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaCap21 = api;
})(typeof window !== 'undefined' ? window : globalThis);
