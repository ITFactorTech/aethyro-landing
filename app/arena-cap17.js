// Arena capability 17 — finite integer sets (pilot tier).
// Prereg: prereg-2026-12-29-arena-cap17-sets-composition.md Arm A.
// Scope-locked forms only; everything else delegates to arena-cap16
// unchanged. Exact set recompute; set equality (order/duplicates in
// literals collapse, declared in prereg). Out-of-scope (complement,
// Cartesian product, power set, non-integer/nested) ABSTAINs via
// delegation. No LLM/network, live_write=false.
(function (root) {
  'use strict';
  var cap16 = null;
  try { if (typeof require !== 'undefined') cap16 = require('./arena-cap16.js'); } catch (e) { cap16 = null; }
  if (!cap16 && root.ArenaCap16) cap16 = root.ArenaCap16;

  var SET = '(\\{[^}]*\\})';
  var FORMS = [
    { op: 'union',     re: new RegExp('^' + SET + ' union ' + SET + ' = ' + SET + '$') },
    { op: 'union',     re: new RegExp('^the union of ' + SET + ' and ' + SET + ' equals ' + SET + '$') },
    { op: 'intersect', re: new RegExp('^' + SET + ' intersect ' + SET + ' = ' + SET + '$') },
    { op: 'intersect', re: new RegExp('^the intersection of ' + SET + ' and ' + SET + ' equals ' + SET + '$') },
    { op: 'minus',     re: new RegExp('^' + SET + ' minus ' + SET + ' = ' + SET + '$') },
    { op: 'minus',     re: new RegExp('^the difference of ' + SET + ' and ' + SET + ' equals ' + SET + '$') },
    { op: 'cardinality', re: new RegExp('^\\|' + SET + '\\| = (-?\\d+)$') },
    { op: 'cardinality', re: new RegExp('^the cardinality of ' + SET + ' equals (-?\\d+)$') },
    { op: 'subset',    re: new RegExp('^' + SET + ' subset of ' + SET + ' = (true|false)$') },
    { op: 'subset',    re: new RegExp('^' + SET + ' is a subset of ' + SET + ': (true|false)$') }
  ];
  // Parse a set literal; maxElem bounds element values. Returns Set or null.
  function parseSet(lit, maxElem) {
    var inner = lit.slice(1, -1).trim();
    if (inner === '') return new Set();
    var parts = inner.split(',');
    if (parts.length > 10) return null;
    var s = new Set();
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i].trim();
      if (!/^\d+$/.test(p)) return null;
      var v = Number(p);
      if (v > maxElem) return null;
      s.add(v);
    }
    return s;
  }
  function eqSet(a, b) {
    if (a.size !== b.size) return false;
    var ok = true;
    a.forEach(function (x) { if (!b.has(x)) ok = false; });
    return ok;
  }
  function fmt(x) {
    if (x instanceof Set) return '{' + Array.from(x).sort(function (a, b) { return a - b; }).join(', ') + '}';
    return String(x);
  }
  function parse(text) {
    var t = String(text == null ? '' : text).trim().toLowerCase();
    for (var i = 0; i < FORMS.length; i++) {
      var m = t.match(FORMS[i].re); if (!m) continue;
      var op = FORMS[i].op;
      var A = parseSet(m[1], 9);
      if (!A) return null;
      if (op === 'cardinality') {
        var claim = Number(m[2]);
        if (claim < 0 || claim > 99) return null;
        return { op: op, truth: A.size, claim: claim };
      }
      var B = parseSet(m[2], 9);
      if (!B) return null;
      if (op === 'subset') {
        var truth = true;
        A.forEach(function (x) { if (!B.has(x)) truth = false; });
        return { op: op, truth: truth, claim: m[3] === 'true' };
      }
      var C = parseSet(m[3], 99);
      if (!C) return null;
      var result = new Set();
      if (op === 'union') { A.forEach(function (x) { result.add(x); }); B.forEach(function (x) { result.add(x); }); }
      else if (op === 'intersect') { A.forEach(function (x) { if (B.has(x)) result.add(x); }); }
      else { A.forEach(function (x) { if (!B.has(x)) result.add(x); }); }
      return { op: op, truth: result, claim: C };
    }
    return null;
  }
  function check(text) {
    var f = parse(text);
    if (!f) {
      if (cap16) return cap16.check(text);
      return { verdict: 'ABSTAIN', kind: null, claimed: null, computed: null, confidence: 0,
        abstainMeter: 100, steps: [], receipt: { verdict: 'ABSTAIN', live_write: false } };
    }
    var ok = (f.truth instanceof Set) ? eqSet(f.claim, f.truth) : f.claim === f.truth;
    var verdict = ok ? 'ANSWER' : 'REJECT';
    var detail = f.op + ' claimed ' + fmt(f.claim) + ' (exact value ' + fmt(f.truth) + ')';
    return { verdict: verdict, kind: 'sets', claimed: fmt(f.claim), computed: detail,
      confidence: 100, abstainMeter: 0,
      steps: [
        { label: 'Parse', detail: detail },
        { label: 'Recompute exactly', detail: f.op + ' = ' + fmt(f.truth) },
        { label: 'Verdict', detail: verdict + (ok ? ' — consistent' : ' — inconsistent, trap caught') }
      ],
      receipt: { verdict: verdict, live_write: false } };
  }
  var api = { check: check, parse: parse, family: 'arena.cap17.sets', live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaCap17 = api;
})(typeof window !== 'undefined' ? window : globalThis);
