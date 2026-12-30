// Arena capability 9 — descriptive statistics verification (pilot tier).
// Prereg: prereg-2026-12-29-arena-cap9-statistics-organic-intake.md.
// Scope-locked forms only; everything else delegates to arena-cap8
// unchanged. Exact rational recompute via integer cross-multiplication.
// Tied mode is out of scope (ABSTAIN via delegation), never guessed.
// No LLM/network, live_write=false.
(function (root) {
  'use strict';
  var cap8 = null;
  try { if (typeof require !== 'undefined') cap8 = require('./arena-cap8.js'); } catch (e) { cap8 = null; }
  if (!cap8 && root.ArenaCap8) cap8 = root.ArenaCap8;

  var CLAIM = '(\\d{1,5})(?:\\/(\\d{1,5}))?';
  var FORMS = [
    new RegExp('^(mean|median|mode|range) of ([0-9 ]+) = ' + CLAIM + '$'),
    new RegExp('^(mean|median|mode|range) of numbers ([0-9, ]+) equals ' + CLAIM + '$')
  ];
  function parse(text) {
    var t = String(text == null ? '' : text).trim().toLowerCase();
    for (var i = 0; i < FORMS.length; i++) {
      var m = t.match(FORMS[i]); if (!m) continue;
      var raw = m[2].split(/[ ,]+/).filter(function (s) { return s.length; });
      // Reject malformed separators the regex let through (e.g. double spaces
      // are fine; empty tokens already filtered, count is the real gate).
      var list = raw.map(Number);
      if (list.length < 3 || list.length > 7) return null;
      for (var j = 0; j < list.length; j++) {
        if (!Number.isInteger(list[j]) || list[j] < 1 || list[j] > 50) return null;
      }
      var p = +m[3], q = m[4] ? +m[4] : 1;
      if (p < 0 || p > 10000 || q < 1 || q > 10000) return null;
      return { op: m[1], list: list, p: p, q: q };
    }
    return null;
  }
  function truth(f) {
    var s = f.list.slice().sort(function (a, b) { return a - b; });
    var n = f.list.length;
    if (f.op === 'mean') {
      var sum = 0; for (var i = 0; i < n; i++) sum += f.list[i];
      return [sum, n];
    }
    if (f.op === 'median') {
      return n % 2 ? [s[(n - 1) / 2], 1] : [s[n / 2 - 1] + s[n / 2], 2];
    }
    if (f.op === 'range') return [s[n - 1] - s[0], 1];
    // mode: unique most-frequent only; tie => null (out of scope)
    var freq = {}, best = null, bf = 0, tied = false;
    for (var k = 0; k < n; k++) freq[f.list[k]] = (freq[f.list[k]] || 0) + 1;
    for (var v in freq) {
      if (freq[v] > bf) { bf = freq[v]; best = +v; tied = false; }
      else if (freq[v] === bf) { tied = true; }
    }
    if (tied || bf < 2) return null;
    return [best, 1];
  }
  function check(text) {
    var f = parse(text);
    var tr = f ? truth(f) : null;
    if (!f || !tr) {
      if (cap8) return cap8.check(text);
      return { verdict: 'ABSTAIN', kind: null, claimed: null, computed: null, confidence: 0,
        abstainMeter: 100, steps: [], receipt: { verdict: 'ABSTAIN', live_write: false } };
    }
    var ok = f.p * tr[1] === f.q * tr[0];
    var verdict = ok ? 'ANSWER' : 'REJECT';
    var detail = 'truth ' + tr[0] + '/' + tr[1] + ' vs claimed ' + f.p + '/' + f.q +
      ' (cross ' + (f.p * tr[1]) + ' vs ' + (f.q * tr[0]) + ')';
    return { verdict: verdict, kind: 'statistics', claimed: f.p + '/' + f.q, computed: detail,
      confidence: 100, abstainMeter: 0,
      steps: [
        { label: 'Parse', detail: f.op + ' of [' + f.list.join(', ') + '], claimed ' + f.p + '/' + f.q },
        { label: 'Recompute exactly', detail: detail },
        { label: 'Verdict', detail: verdict + (ok ? ' — consistent' : ' — inconsistent, trap caught') }
      ],
      receipt: { verdict: verdict, live_write: false } };
  }
  var api = { check: check, parse: parse, family: 'arena.cap9.statistics', live_write: false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaCap9 = api;
})(typeof window !== 'undefined' ? window : globalThis);
