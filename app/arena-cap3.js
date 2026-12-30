// Arena capability 3 — exponentiation verification (pilot tier).
// Prereg: prereg-2026-12-29-arena-cap3-exponentiation.md. Scope-locked forms
// only; everything else delegates to arena-cap2 (hence cap1/core) unchanged.
// Exact integer recompute. No LLM, no network, live_write=false.
(function (root) {
  'use strict';
  var cap2 = null;
  try { if (typeof require !== 'undefined') cap2 = require('./arena-cap2.js'); } catch (e) { cap2 = null; }
  if (!cap2 && root.ArenaCap2) cap2 = root.ArenaCap2;

  var FORMS = [
    { re:/^(\d+)\s*\^\s*(\d+)\s*=\s*([\d,]+)$/,
      pick:function(m){ return { a:+m[1], b:+m[2], claimed:+m[3].replace(/,/g,'') }; } },
    { re:/^(\d+)\s+to the power of\s+(\d+)\s*=\s*([\d,]+)$/,
      pick:function(m){ return { a:+m[1], b:+m[2], claimed:+m[3].replace(/,/g,'') }; } },
    { re:/^(\d+)\s+squared\s*=\s*([\d,]+)$/,
      pick:function(m){ return { a:+m[1], b:2, claimed:+m[2].replace(/,/g,'') }; } },
    { re:/^(\d+)\s+cubed\s*=\s*([\d,]+)$/,
      pick:function(m){ return { a:+m[1], b:3, claimed:+m[2].replace(/,/g,'') }; } }
  ];
  function parse(text) {
    var t = String(text == null ? '' : text).trim().toLowerCase();
    for (var i=0;i<FORMS.length;i++) {
      var m=t.match(FORMS[i].re); if(!m) continue;
      var f=FORMS[i].pick(m);
      if (f.a<2||f.a>12||f.b<2||f.b>8) return null;      // scope lock
      if (Math.pow(f.a,f.b)>10000000) return null;
      if (!(f.claimed>=0)) return null;
      return f;
    }
    return null;
  }
  function check(text) {
    var f=parse(text);
    if (!f) {
      if (cap2) return cap2.check(text);
      return { verdict:'ABSTAIN', kind:null, claimed:null, computed:null, confidence:0,
        abstainMeter:100, steps:[], receipt:{ verdict:'ABSTAIN', live_write:false } };
    }
    var computed=Math.pow(f.a,f.b);
    var ok=(f.claimed===computed);
    var verdict=ok?'ANSWER':'REJECT';
    return { verdict:verdict, kind:'exponentiation', claimed:f.claimed, computed:computed,
      confidence:100, abstainMeter:0,
      steps:[
        { label:'Parse', detail:f.a+'^'+f.b+' = '+f.claimed+' (claimed)' },
        { label:'Recompute exactly', detail:f.a+'^'+f.b+' = '+computed },
        { label:'Verdict', detail:verdict+(ok?' — consistent':' — inconsistent, trap caught') }
      ],
      receipt:{ verdict:verdict, live_write:false } };
  }
  var api={ check:check, parse:parse, family:'arena.cap3.exponentiation', live_write:false };
  if (typeof module!=='undefined' && module.exports) module.exports=api;
  root.ArenaCap3=api;
})(typeof window!=='undefined'?window:globalThis);
