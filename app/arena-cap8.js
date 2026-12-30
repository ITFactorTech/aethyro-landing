// Arena capability 8 — probability verification (pilot tier).
// Prereg: prereg-2026-12-29-arena-cap8-probability.md. Scope-locked forms
// only; everything else delegates to arena-cap7 unchanged. Exact rational
// recompute via integer cross-multiplication (equivalent unreduced
// fractions are consistent). No LLM/network, live_write=false.
(function (root) {
  'use strict';
  var cap7 = null;
  try { if (typeof require !== 'undefined') cap7 = require('./arena-cap7.js'); } catch (e) { cap7 = null; }
  if (!cap7 && root.ArenaCap7) cap7 = root.ArenaCap7;

  var N = '(\\d{1,5})';
  var FORMS = [
    { op:'without',    re:new RegExp('^probability red then red without replacement bag ' + N + ' red ' + N + ' blue = ' + N + '/' + N + '$') },
    { op:'with',       re:new RegExp('^probability red then red with replacement bag ' + N + ' red ' + N + ' blue = ' + N + '/' + N + '$') },
    { op:'complement', re:new RegExp('^probability not red bag ' + N + ' red ' + N + ' blue = ' + N + '/' + N + '$') },
    { op:'single',     re:new RegExp('^probability red bag ' + N + ' red ' + N + ' blue = ' + N + '/' + N + '$') },
    { op:'without',    re:new RegExp('^probability of red then red without replacement from bag with ' + N + ' red and ' + N + ' blue equals ' + N + '/' + N + '$') },
    { op:'with',       re:new RegExp('^probability of red then red with replacement from bag with ' + N + ' red and ' + N + ' blue equals ' + N + '/' + N + '$') },
    { op:'complement', re:new RegExp('^probability of not red from bag with ' + N + ' red and ' + N + ' blue equals ' + N + '/' + N + '$') },
    { op:'single',     re:new RegExp('^probability of red from bag with ' + N + ' red and ' + N + ' blue equals ' + N + '/' + N + '$') }
  ];
  function parse(text) {
    var t = String(text == null ? '' : text).trim().toLowerCase();
    for (var i = 0; i < FORMS.length; i++) {
      var m = t.match(FORMS[i].re); if (!m) continue;
      var f = { op:FORMS[i].op, R:+m[1], B:+m[2], p:+m[3], q:+m[4] };
      if (f.R < 2 || f.R > 20 || f.B < 1 || f.B > 20 ||
          f.p < 0 || f.p > 10000 || f.q < 1 || f.q > 10000) return null;
      return f;
    }
    return null;
  }
  function truth(f) {
    var T = f.R + f.B;
    if (f.op === 'single') return [f.R, T];
    if (f.op === 'complement') return [f.B, T];
    if (f.op === 'with') return [f.R * f.R, T * T];
    return [f.R * (f.R - 1), T * (T - 1)]; // without
  }
  function evaluate(f) {
    var tr = truth(f);
    var ok = f.p * tr[1] === f.q * tr[0];
    return { ok: ok, detail: 'truth ' + tr[0] + '/' + tr[1] + ' vs claimed ' +
      f.p + '/' + f.q + ' (cross ' + (f.p * tr[1]) + ' vs ' + (f.q * tr[0]) + ')' };
  }
  function check(text) {
    var f = parse(text);
    if (!f) {
      if (cap7) return cap7.check(text);
      return { verdict:'ABSTAIN', kind:null, claimed:null, computed:null, confidence:0,
        abstainMeter:100, steps:[], receipt:{ verdict:'ABSTAIN', live_write:false } };
    }
    var ev = evaluate(f);
    var verdict = ev.ok ? 'ANSWER' : 'REJECT';
    return { verdict:verdict, kind:'probability', claimed:f.p + '/' + f.q, computed:ev.detail,
      confidence:100, abstainMeter:0,
      steps:[
        { label:'Parse', detail:'op ' + f.op + ', R=' + f.R + ', B=' + f.B +
            ', claimed ' + f.p + '/' + f.q },
        { label:'Recompute exactly', detail:ev.detail },
        { label:'Verdict', detail:verdict + (ev.ok ? ' — consistent' : ' — inconsistent, trap caught') }
      ],
      receipt:{ verdict:verdict, live_write:false } };
  }
  var api={ check:check, parse:parse, family:'arena.cap8.probability', live_write:false };
  if (typeof module!=='undefined' && module.exports) module.exports=api;
  root.ArenaCap8=api;
})(typeof window!=='undefined'?window:globalThis);
