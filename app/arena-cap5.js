// Arena capability 5 — one-step linear equation verification (pilot tier).
// Prereg: prereg-2026-12-29-arena-cap5-linear-equation.md. Scope-locked
// forms only; everything else delegates to arena-cap4 unchanged.
// Exact integer recompute. No LLM/network, live_write=false.
(function (root) {
  'use strict';
  var cap4 = null;
  try { if (typeof require !== 'undefined') cap4 = require('./arena-cap4.js'); } catch (e) { cap4 = null; }
  if (!cap4 && root.ArenaCap4) cap4 = root.ArenaCap4;

  var I = '(-?\\d{1,4})';
  var FORMS = [
    { op:'add', re:new RegExp('^x \\+ (\\d{1,2}) = ' + I + ', x = ' + I + '$') },
    { op:'sub', re:new RegExp('^x - (\\d{1,2}) = ' + I + ', x = ' + I + '$') },
    { op:'mul', re:new RegExp('^(\\d{1,2})x = ' + I + ', x = ' + I + '$') },
    { op:'div', re:new RegExp('^x / (\\d{1,2}) = ' + I + ', x = ' + I + '$') },
    { op:'add', re:new RegExp('^x plus (\\d{1,2}) equals ' + I + ', x equals ' + I + '$') },
    { op:'sub', re:new RegExp('^x minus (\\d{1,2}) equals ' + I + ', x equals ' + I + '$') },
    { op:'mul', re:new RegExp('^(\\d{1,2}) times x equals ' + I + ', x equals ' + I + '$') },
    { op:'div', re:new RegExp('^x divided by (\\d{1,2}) equals ' + I + ', x equals ' + I + '$') }
  ];
  function parse(text) {
    var t = String(text == null ? '' : text).trim().toLowerCase();
    for (var i = 0; i < FORMS.length; i++) {
      var m = t.match(FORMS[i].re); if (!m) continue;
      var a = +m[1], b = +m[2], c = +m[3], op = FORMS[i].op;
      if ((op === 'mul' || op === 'div') && (a < 2 || a > 50)) return null;
      if ((op === 'add' || op === 'sub') && (a < 1 || a > 99)) return null;
      if (b < -5000 || b > 5000 || c < -5000 || c > 5000) return null;
      return { op:op, a:a, b:b, c:c };
    }
    return null;
  }
  function trueX(f) {
    if (f.op === 'add') return f.b - f.a;
    if (f.op === 'sub') return f.b + f.a;
    if (f.op === 'mul') return f.b % f.a === 0 ? f.b / f.a : null; // non-integer: no integer c consistent
    return f.a * f.b;
  }
  function check(text) {
    var f = parse(text);
    if (!f) {
      if (cap4) return cap4.check(text);
      return { verdict:'ABSTAIN', kind:null, claimed:null, computed:null, confidence:0,
        abstainMeter:100, steps:[], receipt:{ verdict:'ABSTAIN', live_write:false } };
    }
    var tx = trueX(f);
    var ok = (tx !== null && f.c === tx);
    var verdict = ok ? 'ANSWER' : 'REJECT';
    return { verdict:verdict, kind:'linear_equation', claimed:f.c, computed:tx,
      confidence:100, abstainMeter:0,
      steps:[
        { label:'Parse', detail:'op '+f.op+', a='+f.a+', b='+f.b+', claimed x='+f.c },
        { label:'Recompute exactly', detail:'true x = '+(tx === null ? 'non-integer' : tx) },
        { label:'Verdict', detail:verdict+(ok?' — consistent':' — inconsistent, trap caught') }
      ],
      receipt:{ verdict:verdict, live_write:false } };
  }
  var api={ check:check, parse:parse, family:'arena.cap5.linear_equation', live_write:false };
  if (typeof module!=='undefined' && module.exports) module.exports=api;
  root.ArenaCap5=api;
})(typeof window!=='undefined'?window:globalThis);
