// Arena capability 6 — ratio / proportion verification (pilot tier).
// Prereg: prereg-2026-12-29-arena-cap6-ratio-proportion.md. Scope-locked
// forms only; everything else delegates to arena-cap5 unchanged.
// Exact integer cross-product recompute. No LLM/network, live_write=false.
(function (root) {
  'use strict';
  var cap5 = null;
  try { if (typeof require !== 'undefined') cap5 = require('./arena-cap5.js'); } catch (e) { cap5 = null; }
  if (!cap5 && root.ArenaCap5) cap5 = root.ArenaCap5;

  var N = '(\\d{1,4})';
  var FORMS = [
    { op:'equiv',    re:new RegExp('^ratio ' + N + ':' + N + ' = ' + N + ':' + N + '$') },
    { op:'scale',    re:new RegExp('^ratio ' + N + ':' + N + ' scaled by ' + N + ' = ' + N + ':' + N + '$') },
    { op:'simplify', re:new RegExp('^ratio ' + N + ':' + N + ' simplified = ' + N + ':' + N + '$') },
    { op:'solve',    re:new RegExp('^proportion ' + N + ':' + N + ' = ' + N + ':x, x = ' + N + '$') },
    { op:'equiv',    re:new RegExp('^ratio ' + N + ' to ' + N + ' equals ' + N + ' to ' + N + '$') },
    { op:'scale',    re:new RegExp('^ratio ' + N + ' to ' + N + ' scaled by ' + N + ' equals ' + N + ' to ' + N + '$') },
    { op:'simplify', re:new RegExp('^ratio ' + N + ' to ' + N + ' simplified equals ' + N + ' to ' + N + '$') },
    { op:'solve',    re:new RegExp('^proportion ' + N + ' to ' + N + ' equals ' + N + ' to x, x equals ' + N + '$') }
  ];
  function gcd(a, b) { return b ? gcd(b, a % b) : a; }
  function parse(text) {
    var t = String(text == null ? '' : text).trim().toLowerCase();
    for (var i = 0; i < FORMS.length; i++) {
      var m = t.match(FORMS[i].re); if (!m) continue;
      var op = FORMS[i].op, f;
      if (op === 'scale') f = { op:op, a:+m[1], b:+m[2], k:+m[3], c:+m[4], d:+m[5] };
      else f = { op:op, a:+m[1], b:+m[2], k:null, c:+m[3], d:+m[4] };
      if (f.a < 1 || f.a > 1000 || f.b < 1 || f.b > 1000 ||
          f.c < 1 || f.c > 1000 || f.d < 1 || f.d > 1000) return null;
      if (op === 'scale' && (f.k < 2 || f.k > 20)) return null;
      return f;
    }
    return null;
  }
  function evaluate(f) {
    if (f.op === 'equiv' || f.op === 'solve')
      return { ok: f.a * f.d === f.b * f.c,
               detail: 'cross-multiply ' + f.a + '*' + f.d + '=' + (f.a * f.d) +
                       ' vs ' + f.b + '*' + f.c + '=' + (f.b * f.c) };
    if (f.op === 'scale')
      return { ok: f.c === f.a * f.k && f.d === f.b * f.k,
               detail: 'scaled truth ' + (f.a * f.k) + ':' + (f.b * f.k) };
    var g = gcd(f.a, f.b);
    return { ok: f.c === f.a / g && f.d === f.b / g,
             detail: 'gcd ' + g + ', lowest terms ' + (f.a / g) + ':' + (f.b / g) };
  }
  function check(text) {
    var f = parse(text);
    if (!f) {
      if (cap5) return cap5.check(text);
      return { verdict:'ABSTAIN', kind:null, claimed:null, computed:null, confidence:0,
        abstainMeter:100, steps:[], receipt:{ verdict:'ABSTAIN', live_write:false } };
    }
    var ev = evaluate(f);
    var verdict = ev.ok ? 'ANSWER' : 'REJECT';
    return { verdict:verdict, kind:'ratio_proportion',
      claimed:f.c + ':' + f.d, computed:ev.detail, confidence:100, abstainMeter:0,
      steps:[
        { label:'Parse', detail:'op ' + f.op + ', ' + f.a + ':' + f.b +
            (f.k ? ' scaled by ' + f.k : '') + ', claimed ' + f.c + ':' + f.d },
        { label:'Recompute exactly', detail:ev.detail },
        { label:'Verdict', detail:verdict + (ev.ok ? ' — consistent' : ' — inconsistent, trap caught') }
      ],
      receipt:{ verdict:verdict, live_write:false } };
  }
  var api={ check:check, parse:parse, family:'arena.cap6.ratio_proportion', live_write:false };
  if (typeof module!=='undefined' && module.exports) module.exports=api;
  root.ArenaCap6=api;
})(typeof window!=='undefined'?window:globalThis);
