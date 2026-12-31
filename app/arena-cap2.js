// Arena capability 2 — fraction arithmetic verification (pilot tier).
// Prereg: prereg-2026-12-29-arena-cap2-fractions.md. Scope-locked forms only;
// everything else delegates to arena-cap1 unchanged. Exact rational recompute.
// No LLM, no network, live_write=false. Claim lives in ledger record only.
(function (root) {
  'use strict';
  var cap1 = null;
  try { if (typeof require !== 'undefined') cap1 = require('./arena-cap1.js'); } catch (e) { cap1 = null; }
  if (!cap1 && root.ArenaCap1) cap1 = root.ArenaCap1;

  var FR = '(\\d+)\\s*/\\s*(\\d+)';
  var FORMS = [
    { re: new RegExp('^' + FR + '\\s*([+\\-*/])\\s*' + FR + '\\s*=\\s*' + FR + '$'),
      pick: function (m) { return { a:+m[1], b:+m[2], op:m[3], c:+m[4], d:+m[5], e:+m[6], f:+m[7] }; } },
    { re: new RegExp('^' + FR + '\\s+(plus|minus|times|divided by)\\s+' + FR + '\\s+equals\\s+' + FR + '$'),
      pick: function (m) { var ops={plus:'+',minus:'-',times:'*','divided by':'/'};
        return { a:+m[1], b:+m[2], op:ops[m[3]], c:+m[4], d:+m[5], e:+m[6], f:+m[7] }; } }
  ];
  function parse(text) {
    var t = String(text == null ? '' : text).trim().toLowerCase();
    for (var i = 0; i < FORMS.length; i++) {
      var m = t.match(FORMS[i].re); if (!m) continue;
      var f = FORMS[i].pick(m);
      // Scope lock ranges; outside => delegate/ABSTAIN, never guess.
      if (f.a<1||f.a>12||f.c<1||f.c>12||f.b<2||f.b>12||f.d<2||f.d>12) return null;
      if (f.e<0||f.e>1000||f.f<1||f.f>1000) return null;
      return f;
    }
    return null;
  }
  function truth(f) {
    if (f.op==='+') return [f.a*f.d+f.c*f.b, f.b*f.d];
    if (f.op==='-') return [f.a*f.d-f.c*f.b, f.b*f.d];
    if (f.op==='*') return [f.a*f.c, f.b*f.d];
    return [f.a*f.d, f.b*f.c];
  }
  function check(text) {
    var f = parse(text);
    if (!f) {
      if (cap1) return cap1.check(text);
      return { verdict:'ABSTAIN', kind:null, claimed:null, computed:null, confidence:0,
        abstainMeter:100, steps:[], receipt:{ verdict:'ABSTAIN', live_write:false } };
    }
    var tr = truth(f), tn = tr[0], td = tr[1];
    var ok = (f.e*td === tn*f.f); // cross-multiply: unreduced equivalents consistent
    var verdict = ok ? 'ANSWER' : 'REJECT';
    return { verdict:verdict, kind:'fraction_arithmetic',
      claimed:f.e+'/'+f.f, computed:tn+'/'+td, confidence:100, abstainMeter:0,
      steps:[
        { label:'Parse', detail:f.a+'/'+f.b+' '+f.op+' '+f.c+'/'+f.d+' = '+f.e+'/'+f.f+' (claimed)' },
        { label:'Recompute exactly', detail:'truth '+tn+'/'+td+'; cross-multiply '+f.e+'*'+td+' vs '+tn+'*'+f.f },
        { label:'Verdict', detail:verdict+(ok?' — consistent':' — inconsistent, trap caught') }
      ],
      receipt:{ verdict:verdict, live_write:false } };
  }
  var api = { check:check, parse:parse, family:'arena.cap2.fraction_arithmetic', live_write:false };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ArenaCap2 = api;
})(typeof window !== 'undefined' ? window : globalThis);
